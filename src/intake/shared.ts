import { z } from "zod";
import { type DraftLine, draftWorkloadSchema } from "@/schema/workload";

// The intake endpoint's contract, safe for the browser: no prompt, no model
// schema, no server code. `respond.ts` re-exports it for the server side.

export const MAX_DESCRIPTION = 2000;

export const INTAKE_FAILURES = [
  "empty",
  "too_long",
  "rate_limited",
  "disabled",
  "timeout",
  "budget_reached",
  "gateway_error",
  "invalid_output",
  "no_workload",
] as const;
export type IntakeFailure = (typeof INTAKE_FAILURES)[number];

export type IntakeResponse =
  | { ok: true; lines: DraftLine[] }
  | { ok: false; reason: IntakeFailure };

// One plain message per failure; each one points back to the manual form.
export const INTAKE_MESSAGES: Record<IntakeFailure, string> = {
  empty: "Type a description first, or fill the form below.",
  too_long: `That is over ${MAX_DESCRIPTION.toLocaleString("en-US")} characters. Shorten it, or fill the form below.`,
  // The visitor's own limits: also the answer when that limiter is down (it
  // fails closed) and after the visitor's daily cap of 20, so it neither
  // blames the visitor nor names a wait. The daily total for every visitor
  // together (intake_all) answers budget_reached instead.
  rate_limited:
    "The AI helper cannot take more requests from this network right now. Try again later, or fill the form below.",
  disabled:
    "The AI helper is switched off right now. The form below works without it.",
  // The daily total for every visitor (back the next UTC day) or the key's
  // own limit, such as a spent prepaid balance (back only once topped up):
  // it names no time.
  budget_reached:
    "The AI helper has reached its spending limit for now. Fill in the form below instead; it works the same.",
  timeout: "The AI helper took too long. Try again, or fill the form below.",
  gateway_error:
    "The AI helper is not available right now. The form below works without it.",
  invalid_output:
    "The AI helper returned something we could not use. Try rewording it, or fill the form below.",
  no_workload:
    "We could not find a workload in that. Say what you use an LLM for and roughly how much, or fill the form below.",
};

const responseSchema = z.union([
  z.object({ ok: z.literal(true), lines: draftWorkloadSchema.shape.lines }),
  z.object({ ok: z.literal(false), reason: z.enum(INTAKE_FAILURES) }),
]);

// The browser's reading of the endpoint's answer. Anything unexpected (an
// HTML error page, a body that was not JSON, lines the form cannot hold)
// reads as gateway_error, so the form never loads a bad line.
export function readIntakeResponse(json: unknown): IntakeResponse {
  const parsed = responseSchema.safeParse(json);
  return parsed.success ? parsed.data : { ok: false, reason: "gateway_error" };
}
