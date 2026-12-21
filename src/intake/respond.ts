import { normalize } from "./normalize";
import {
  type IntakeFailure,
  type IntakeResponse,
  MAX_DESCRIPTION,
} from "./shared";

export {
  INTAKE_FAILURES,
  INTAKE_MESSAGES,
  type IntakeFailure,
  type IntakeResponse,
  MAX_DESCRIPTION,
} from "./shared";

export const TIMEOUT_MS = 10_000;

export interface IntakeDeps {
  enabled: boolean;
  // The visitor's own limit, then the daily total for every visitor together.
  allow: () => Promise<boolean>;
  allowTotal: () => Promise<boolean>;
  call: (description: string, signal: AbortSignal) => Promise<unknown>;
  modelIds: readonly string[];
  classify: (
    error: unknown,
  ) => "timeout" | "budget_reached" | "invalid_output" | "gateway_error";
}

const TIMED_OUT = Symbol("timed out");

// The intake endpoint's decisions, cheapest check first; nothing later runs
// once a check fails. The model is reached only by a description that is
// present, within the limit, while intake is on, the visitor is under their
// rate limit and today's total for every visitor is not used up.
export async function respond(
  body: unknown,
  deps: IntakeDeps,
): Promise<{ status: number; body: IntakeResponse }> {
  const fail = (reason: IntakeFailure, status = 200) => ({
    status,
    body: { ok: false as const, reason },
  });

  const given =
    typeof body === "object" && body !== null && "description" in body
      ? body.description
      : undefined;
  if (typeof given !== "string") return fail("empty", 400);
  const description = given.trim();
  if (description === "") return fail("empty", 400);
  if (description.length > MAX_DESCRIPTION) return fail("too_long", 413);

  if (!deps.enabled) return fail("disabled");
  if (!(await deps.allow())) return fail("rate_limited", 429);
  // The total's refusal (or its limiter failing) is "the AI helper has
  // reached its spending limit": true of the total, whoever is asking.
  if (!(await deps.allowTotal())) return fail("budget_reached", 429);

  // The timer both aborts the request and settles the race, so a call that
  // ignores its signal still ends here after TIMEOUT_MS.
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(TIMED_OUT);
    }, TIMEOUT_MS);
  });
  let raw: unknown;
  try {
    raw = await Promise.race([
      deps.call(description, controller.signal),
      timedOut,
    ]);
  } catch (error) {
    const reason =
      error === TIMED_OUT || controller.signal.aborted
        ? "timeout"
        : deps.classify(error);
    // Never the error itself: provider messages can quote the request.
    console.error("Intake call failed", reason);
    return fail(reason);
  } finally {
    clearTimeout(timer);
  }

  const result = normalize(raw, deps.modelIds, description);
  return result.ok
    ? { status: 200, body: { ok: true, lines: result.lines } }
    : fail(result.reason);
}
