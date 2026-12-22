// Pure pieces of LeadForm: what it sends and what it shows. Kept apart from
// the component so they can be tested without a DOM.
import type { saveLead } from "@/app/actions";
import { LEAD_LIMITS } from "@/schema/leadLimits";

type Answer = Awaited<ReturnType<typeof saveLead>>;
type Failure = Extract<Answer, { ok: false }>["error"];

export type Outcome =
  | { kind: "success"; message: string }
  | { kind: "error"; message: string; focus: "alert" | "email" };

// One message, true in every case: the answer never says whether the email
// went out or the address was already stored.
const SUCCESS =
  "Saved. We will try to email you the link. This page's address is your report, so keep it.";

// After a call request when no meeting link is set: the request is stored
// (server/leads.ts, wants_call) for a person at Meterline; nothing about the
// call is sent. The report link email is, so the sentence says which.
export const CALL_SAVED =
  "Your call request is saved with your email. A person at Meterline follows up by email; nothing about the call is sent automatically.";

const BAD_EMAIL: Outcome = {
  kind: "error",
  message: "Enter a valid email address",
  focus: "email",
};

// "invalid" is not here: the email is the one field whose typed value the
// server can still refuse (a@b..com), so it reads as the email's own error.
const FAILURE: Record<Exclude<Failure, "invalid">, string> = {
  rate_limited: "Too many attempts from this network. Try again in an hour.",
  server:
    "Something went wrong on our side. Your report link still works; try again in a minute.",
};

// The action's input from the submitted form.
export function leadFrom(
  form: FormData,
  p: {
    reportId: string;
    kind: "save_report" | "price_alert";
    wantsCall: boolean;
  },
) {
  const text = (name: string) => String(form.get(name) ?? "");
  return {
    email: text("email").trim(),
    company: text("company"),
    role: text("role"),
    spendBand: text("spendBand") || undefined, // "Prefer not to say"
    kind: p.kind,
    wantsCall: p.wantsCall,
    reportId: p.reportId,
    // The honeypot's input is named rs_extra (no autofill fills that); the
    // action reads it as `website`.
    website: text("rs_extra"),
  };
}

// Plain code, not the schema: zod stays off the report page. Looser than
// the server's rule, never stricter (tested against the real schema); the
// server, which validates everything with the schema, decides.
function plausibleEmail(raw: string): boolean {
  const email = raw.trim();
  const at = email.indexOf("@");
  return (
    email.length > 0 &&
    email.length <= LEAD_LIMITS.email &&
    !/\s/.test(email) &&
    at > 0 &&
    at === email.lastIndexOf("@") &&
    email.slice(at + 1).includes(".")
  );
}

// A bad email is caught before any request, and the email field takes focus.
export function emailProblem(email: string): Outcome | null {
  return plausibleEmail(email) ? null : BAD_EMAIL;
}

// What the form shows for the action's answer. A call that throws (offline,
// or the request failed) is the server case.
export async function leadOutcome(
  call: () => Promise<Answer>,
): Promise<Outcome> {
  let answer: Answer;
  try {
    answer = await call();
  } catch {
    answer = { ok: false, error: "server" };
  }
  if (answer.ok) return { kind: "success", message: SUCCESS };
  if (answer.error === "invalid") return BAD_EMAIL;
  return { kind: "error", message: FAILURE[answer.error], focus: "alert" };
}
