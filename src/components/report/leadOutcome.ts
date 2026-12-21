// Pure pieces of LeadForm: what it sends and what it shows. Kept apart from
// the component so they can be tested without a DOM.
import type { saveLead } from "@/app/actions";
import { leadSchema } from "@/schema/workload";

type Answer = Awaited<ReturnType<typeof saveLead>>;
type Failure = Extract<Answer, { ok: false }>["error"];

export type Outcome =
  | { kind: "success"; message: string }
  | { kind: "error"; message: string; focus: "alert" | "email" };

// One message, true in every case: the answer never says whether the email
// went out or the address was already stored.
const SUCCESS =
  "Saved. We are emailing you the link now. If it does not arrive, this page's address is your report, so keep it.";

const FAILURE: Record<Failure, string> = {
  invalid: "Check the fields and try again.",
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

// A bad email is caught before any request, and the email field takes focus.
export function emailProblem(email: string): Outcome | null {
  return leadSchema.shape.email.safeParse(email).success
    ? null
    : { kind: "error", message: "Enter a valid email address", focus: "email" };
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
  return answer.ok
    ? { kind: "success", message: SUCCESS }
    : { kind: "error", message: FAILURE[answer.error], focus: "alert" };
}
