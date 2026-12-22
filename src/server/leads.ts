import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { oneLine } from "@/schema/text";
import { type Lead, leadSchema } from "@/schema/workload";
import { db } from "@/server/db/client";
import { leads } from "@/server/db/schema";
import { isReportId, sqlState } from "@/server/reports";

export type StoredLead = Omit<Lead, "website">;

// A store never lets a driver or Drizzle error out: it throws a fixed Error.
export interface LeadStore {
  // Inserts the lead; a repeat of (reportId, email, kind) changes only
  // wantsCall, which it can turn on but never off.
  save(lead: StoredLead): Promise<void>;
  // This lead's row while its report email has not gone out, else null.
  unsentId(lead: StoredLead): Promise<string | null>;
  // Records that the email provider accepted this row's report email.
  markEmailed(id: string): Promise<void>;
}

// One answer for every saved (or ignored) submission: it never depends on
// whether the lead already existed or on anything the email did.
export type SaveLeadResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "rate_limited" | "server" };

export interface SaveLeadDeps {
  store: LeadStore;
  allow: () => Promise<boolean>;
  reportExists: (id: string) => Promise<boolean>;
  // The client's daily report-email limit; false or a throw: no email.
  allowEmailFromClient: () => Promise<boolean>;
  // The recipient's limit, then the daily total; false or a throw: no email.
  allowEmailTo: (to: string) => Promise<boolean>;
  sendEmail: (
    to: string,
    reportId: string,
    kind: Lead["kind"],
  ) => Promise<boolean>;
  // Runs work after the answer is sent (Next's `after`); never awaited here.
  defer: (work: () => Promise<void>) => void;
}

const OK: SaveLeadResult = { ok: true };
const INVALID: SaveLeadResult = { ok: false, error: "invalid" };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

// Trimmed, and an empty string becomes absent.
const tidy = (v: unknown) =>
  typeof v === "string" ? v.trim() || undefined : v;
// Company and role are free text: only the email may be refused.
const tidyText = (v: unknown) => tidy(typeof v === "string" ? oneLine(v) : v);

// A class-like name ("Error", "TypeError"); anything else could carry
// submitted text, so it is logged as "Error".
function nameOf(e: unknown): string {
  const name = e instanceof Error ? e.name : "";
  return /^[A-Z][A-Za-z]*Error$/.test(name) ? name : "Error";
}

// No log line here holds the email, company, role, or any other input.
export async function saveLeadWith(
  input: unknown,
  deps: SaveLeadDeps,
): Promise<SaveLeadResult> {
  try {
    if (!(await deps.allow())) return { ok: false, error: "rate_limited" };
    // Honeypot: a bot gets the answer a person would, and nothing happens.
    if (
      isRecord(input) &&
      typeof input.website === "string" &&
      input.website !== ""
    )
      return OK;
    const parsed = leadSchema.safeParse(
      isRecord(input)
        ? {
            ...input,
            email: tidy(input.email),
            company: tidyText(input.company),
            role: tidyText(input.role),
          }
        : input,
    );
    if (!parsed.success) return INVALID;
    const { website: _, ...fields } = parsed.data;
    // Wholly lower-cased, so letter case cannot get around the unique index
    // or the per-recipient limit (every common provider ignores it).
    const lead: StoredLead = { ...fields, email: fields.email.toLowerCase() };
    // A lead always belongs to a real report; a malformed ID is never looked up.
    if (!isReportId(lead.reportId) || !(await deps.reportExists(lead.reportId)))
      return INVALID;
    // A repeat submission is stored once (the same single statement either
    // way); it can only add a call request.
    await deps.store.save(lead);
    deps.defer(() => emailLead(lead, deps));
    return OK;
  } catch (e) {
    console.error("saveLead failed", { name: nameOf(e) });
    return { ok: false, error: "server" };
  }
}

// After the answer. The client's limit is charged first, for every
// submission whatever is stored, so a client cannot tell from its own
// allowance whether an address was already emailed. Then, for a lead not yet
// emailed only: the recipient's and the daily limits, the send, and only
// after the provider accepted it, `emailed_at`. A lead already emailed stops
// before those, so repeats spend no recipient or daily allowance.
// Never throws; logs are fixed strings with an error name only.
// ponytail: no claim-before-send, so two simultaneous submits of an unsent
// lead can both send; the per-recipient limit (3 a day) bounds it. Claim with
// `update … set emailed_at … where emailed_at is null returning` before
// sending if that ever matters.
async function emailLead(lead: StoredLead, deps: SaveLeadDeps): Promise<void> {
  try {
    if (!(await deps.allowEmailFromClient())) return;
    const id = await deps.store.unsentId(lead);
    if (!id || !(await deps.allowEmailTo(lead.email))) return;
    if (!(await deps.sendEmail(lead.email, lead.reportId, lead.kind))) return;
    await deps.store.markEmailed(id).catch((e: unknown) => {
      // Sent, but a repeat may send it again.
      console.error("Report email sent but not recorded", { name: nameOf(e) });
    });
  } catch (e) {
    console.error("Report email failed", { name: nameOf(e) });
  }
}

// Same rules as the report store (reports.ts): db() and the query inside the
// try, log `{ name, code }` only (Drizzle's message holds the parameters: the
// email and company), throw a fixed Error with no cause.
function storeError(op: "save" | "read" | "update", e: unknown): Error {
  const message = `Lead store ${op} failed`;
  console.error(message, {
    name: e instanceof Error ? e.name : typeof e,
    code: sqlState(e),
  });
  return new Error(message);
}

export const leadStore: LeadStore = {
  async save(lead) {
    try {
      // `onConflictDoUpdate` (drizzle-orm pg-core/query-builders/insert.d.ts)
      // on the unique index: a repeat inserts nothing and is not an error.
      // It changes only wants_call, which can turn on but never off, so a
      // call asked for on a later submit is kept; every other column, and
      // emailed_at, stays as it was.
      await db()
        .insert(leads)
        .values(lead)
        .onConflictDoUpdate({
          target: [leads.reportId, leads.email, leads.kind],
          set: {
            wantsCall: sql`${leads.wantsCall} or excluded.${sql.identifier(leads.wantsCall.name)}`,
          },
        });
    } catch (e) {
      throw storeError("save", e);
    }
  },
  async unsentId(lead) {
    try {
      const [row] = await db()
        .select({ id: leads.id })
        .from(leads)
        .where(
          and(
            eq(leads.reportId, lead.reportId),
            eq(leads.email, lead.email),
            eq(leads.kind, lead.kind),
            isNull(leads.emailedAt),
          ),
        )
        .limit(1);
      return row?.id ?? null;
    } catch (e) {
      throw storeError("read", e);
    }
  },
  async markEmailed(id) {
    try {
      await db()
        .update(leads)
        .set({ emailedAt: sql`now()` })
        .where(eq(leads.id, id));
    } catch (e) {
      throw storeError("update", e);
    }
  },
};
