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
  // The models a description names exactly, read by plain code.
  named: (description: string) => readonly string[];
  classify: (
    error: unknown,
  ) => "timeout" | "budget_reached" | "invalid_output" | "gateway_error";
}

const TIMED_OUT = Symbol("timed out");

// What a failure log adds to the reason: the HTTP status and the provider's
// error code (`data.error.code`, as @ai-sdk/openai parses OpenAI's error
// body), each only if it is a plain token, so no message, description, key,
// address or URL can reach the log.
function failureDetail(error: unknown): (number | string)[] {
  const e = (typeof error === "object" && error !== null ? error : {}) as {
    statusCode?: unknown;
    data?: { error?: { code?: unknown } };
  };
  const status = e.statusCode;
  const code = e.data?.error?.code;
  return [
    ...(typeof status === "number" &&
    Number.isInteger(status) &&
    status >= 100 &&
    status <= 599
      ? [status]
      : []),
    ...(typeof code === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(code)
      ? [code]
      : []),
  ];
}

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
    console.error("Intake call failed", reason, ...failureDetail(error));
    return fail(reason);
  } finally {
    clearTimeout(timer);
  }

  const result = normalize(
    raw,
    deps.modelIds,
    description,
    deps.named(description),
  );
  return result.ok
    ? { status: 200, body: { ok: true, lines: result.lines } }
    : fail(result.reason);
}
