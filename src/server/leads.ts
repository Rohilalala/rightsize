import "server-only";
import { type Lead, leadSchema } from "@/schema/workload";
import { db } from "@/server/db/client";
import { leads } from "@/server/db/schema";
import { isReportId, sqlState } from "@/server/reports";

export type StoredLead = Omit<Lead, "website">;

// A store never lets a driver or Drizzle error out: it throws a fixed Error.
export interface LeadStore {
  // "exists" when the unique index already holds (reportId, email, kind).
  save(lead: StoredLead): Promise<"created" | "exists">;
}

export type SaveLeadResult =
  | { ok: true; emailed: boolean }
  | { ok: false; error: "invalid" | "rate_limited" | "server" };

export interface SaveLeadDeps {
  store: LeadStore;
  allow: () => Promise<boolean>;
  reportExists: (id: string) => Promise<boolean>;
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

// The local part can be case-sensitive; the domain never is.
function normaliseEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return email.slice(0, at + 1) + email.slice(at + 1).toLowerCase();
}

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
    const lead: StoredLead = { ...fields, email: normaliseEmail(fields.email) };
    // A lead always belongs to a real report; a malformed ID is never looked up.
    if (!isReportId(lead.reportId) || !(await deps.reportExists(lead.reportId)))
      return INVALID;
    // A repeat submission is stored once and emailed once.
    if ((await deps.store.save(lead)) === "exists")
      return { ok: true, emailed: false };
    let emailed = false;
    try {
      emailed = await deps.sendEmail(lead.email, lead.reportId, lead.kind);
    } catch (e) {
      // The lead is saved; a failed email never turns that into an error.
      console.error("Report email failed", { name: nameOf(e) });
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
export const leadStore: LeadStore = {
  async save(lead) {
    try {
      // `onConflictDoNothing` and `returning` (drizzle-orm
      // pg-core/query-builders/insert.d.ts): Postgres returns only rows the
      // insert wrote, so an empty result means the unique index already held
      // this (report_id, email, kind).
      const inserted = await db()
        .insert(leads)
        .values(lead)
        .onConflictDoNothing({
          target: [leads.reportId, leads.email, leads.kind],
        })
        .returning({ id: leads.id });
      return inserted.length > 0 ? "created" : "exists";
    } catch (e) {
      const message = "Lead store save failed";
      console.error(message, {
        name: e instanceof Error ? e.name : typeof e,
        code: sqlState(e),
      });
      throw new Error(message);
    }
  },
};
