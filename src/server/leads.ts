import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { type Lead, leadSchema } from "@/schema/workload";
import { db } from "@/server/db/client";
import { leads } from "@/server/db/schema";
import { isReportId, sqlState } from "@/server/reports";

export type StoredLead = Omit<Lead, "website">;

// A store never lets a driver or Drizzle error out: it throws a fixed Error.
export interface LeadStore {
  // Inserts the lead unless (reportId, email, kind) is already stored, and
  // returns that row: its ID, and whether its report email was sent.
  save(lead: StoredLead): Promise<{ id: string; emailed: boolean }>;
  // Records that the email provider accepted this row's report email.
  markEmailed(id: string): Promise<void>;
}

export type SaveLeadResult =
  | { ok: true; emailed: boolean }
  | { ok: false; error: "invalid" | "rate_limited" | "server" };

export interface SaveLeadDeps {
  store: LeadStore;
  allow: () => Promise<boolean>;
  reportExists: (id: string) => Promise<boolean>;
  // The send limits (client, recipient, daily); false or a throw: no email.
  allowEmail: (to: string) => Promise<boolean>;
  sendEmail: (
    to: string,
    reportId: string,
    kind: Lead["kind"],
  ) => Promise<boolean>;
}

const INVALID: SaveLeadResult = { ok: false, error: "invalid" };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

// Trimmed, and an empty string becomes absent.
const tidy = (v: unknown) =>
  typeof v === "string" ? v.trim() || undefined : v;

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
      return { ok: true, emailed: false };
    const parsed = leadSchema.safeParse(
      isRecord(input)
        ? {
            ...input,
            email: tidy(input.email),
            company: tidy(input.company),
            role: tidy(input.role),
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
    // A repeat submission is stored once. Its email is sent once: a repeat
    // tries again only if the email never went out.
    const row = await deps.store.save(lead);
    // ponytail: no claim-before-send, so two simultaneous submits of an
    // unsent lead can both send; the per-recipient limit (3 a day) bounds it.
    // Claim with `update … set emailed_at … where emailed_at is null
    // returning` before sending if that ever matters.
    // The lead is saved; a refused limit or a failed email never turns that
    // into an error, and the visitor is not told which happened.
    // Every lead goes through the send limits, and one already emailed
    // answers as a first send would (without sending), so the answer does
    // not tell anyone whether an address is already stored for this report.
    let emailed = false;
    try {
      if (await deps.allowEmail(lead.email))
        emailed =
          row.emailed ||
          (await deps.sendEmail(lead.email, lead.reportId, lead.kind));
    } catch (e) {
      console.error("Report email failed", { name: nameOf(e) });
    }
    if (emailed && !row.emailed)
      try {
        await deps.store.markEmailed(row.id);
      } catch (e) {
        // Sent: the visitor's answer stands. A repeat may send it again.
        console.error("Report email sent but not recorded", {
          name: nameOf(e),
        });
      }
    return { ok: true, emailed };
  } catch (e) {
    console.error("saveLead failed", { name: nameOf(e) });
    return { ok: false, error: "server" };
  }
}

// Same rules as the report store (reports.ts): db() and the query inside the
// try, log `{ name, code }` only (Drizzle's message holds the parameters: the
// email and company), throw a fixed Error with no cause.
function storeError(op: "save" | "update", e: unknown): Error {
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
      // `onConflictDoNothing` and `returning` (drizzle-orm
      // pg-core/query-builders/insert.d.ts): Postgres returns only rows the
      // insert wrote, so an empty result means the unique index already held
      // this (report_id, email, kind); that row is then read.
      const d = db();
      const [created] = await d
        .insert(leads)
        .values(lead)
        .onConflictDoNothing({
          target: [leads.reportId, leads.email, leads.kind],
        })
        .returning({ id: leads.id });
      if (created) return { id: created.id, emailed: false };
      const [existing] = await d
        .select({ id: leads.id, emailedAt: leads.emailedAt })
        .from(leads)
        .where(
          and(
            eq(leads.reportId, lead.reportId),
            eq(leads.email, lead.email),
            eq(leads.kind, lead.kind),
          ),
        )
        .limit(1);
      if (!existing) throw new Error("conflicting lead not found");
      return { id: existing.id, emailed: existing.emailedAt !== null };
    } catch (e) {
      throw storeError("save", e);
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
