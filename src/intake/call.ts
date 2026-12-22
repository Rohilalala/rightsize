/**
 * The one place the app calls a language model (and the only source file that
 * imports a model SDK: `ai` and `@ai-sdk/openai`).
 *
 * Cost bound:
 * - Per call: input is at most the system prompt plus 2,000 characters of
 *   description, under MAX_INPUT_TOKENS; output is at most MAX_OUTPUT_TOKENS;
 *   one attempt (retries off); ten seconds (respond.ts aborts the call).
 * - Per visitor: 5 calls a minute and 20 a day (server/ratelimit.ts, fails
 *   closed).
 * - Every visitor together: 138 calls a day (intake_all in
 *   server/ratelimit.ts, fails closed), at most $0.45 of worst-case spend a
 *   day on gpt-6-luna; its comment has the arithmetic and a test redoes it
 *   from the price snapshot.
 * - Overall, with OPENAI_API_KEY: the key's prepaid balance ($4.98) is a hard
 *   lifetime cap as long as auto-recharge is OFF in the OpenAI billing
 *   settings (the code cannot check that). Once it is spent OpenAI refuses
 *   every request (insufficient_quota, shown as budget_reached), so no day can
 *   exceed it.
 * - Overall, with only AI_GATEWAY_API_KEY: the gateway key carries a hard
 *   daily budget of $4, set when the key is created and enforced by the
 *   gateway before a request starts.
 * Keys are passed explicitly, never left for an SDK to find: with no key the
 * gateway would fall back to the deployment's OIDC token, which its budget
 * does not cover.
 */
import "server-only";
import {
  createOpenAI,
  type OpenAILanguageModelResponsesOptions,
} from "@ai-sdk/openai";
import {
  APICallError,
  createGateway,
  generateText,
  JSONParseError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  TypeValidationError,
} from "ai";
import { snapshot } from "@/data/snapshots/2026-12-22";
import type { ModelPrice } from "@/data/types";
import { LIMITS_BY_KIND } from "@/server/ratelimit";
import { buildPrompt, catalogueFor } from "./prompt";
import { intakeOutputSchema } from "./schema";

// Ten lines of about 120 tokens each, with headroom.
export const MAX_OUTPUT_TOKENS = 1500;
// The system prompt, the output schema and a 2,000-character description stay
// under this many UTF-8 bytes (call.test.ts checks what is sent; 19,536 on
// 2026-12-21), and we assume no tokenizer makes more tokens than bytes, as
// byte-level ones cannot. The fixed framing around them (message roles, the
// response format's name, a few tokens a message) fits in the margin. The
// whole JSON request body is larger (20,341 bytes on 2026-12-21) only by
// syntax the model never reads as text: keys, quotes and escapes.
export const MAX_INPUT_TOKENS = 20_000;

const INSTRUCTIONS = buildPrompt(catalogueFor(snapshot));
// The provider's own default (@ai-sdk/openai openai-provider.ts).
const OPENAI_BASE_URL = "https://api.openai.com/v1";

// The most the intake may cost in a day at worst: intake_all's calls, each
// at worstCaseCallCost. A model over it is never called.
export const MAX_DAILY_SPEND = 0.45;

// The last INTAKE_MODEL logged as switching the intake off, so each is
// logged once per process.
let offLogged: string | undefined;

// Which key and model the intake uses, or null when it is not configured.
// Blank or whitespace-only values count as unset. With both keys set, OpenAI
// wins: it is the owner's funded key, whose prepaid balance is the hard cap.
// The model must be priced in the snapshot and fit the daily cap; otherwise
// the intake is off (the visitor is told it is switched off), on either
// path, so a dearer model can never be deployed past the cap by mistake.
export function intakeConfig() {
  const model = process.env.INTAKE_MODEL?.trim();
  const openai = process.env.OPENAI_API_KEY?.trim();
  const gateway = process.env.AI_GATEWAY_API_KEY?.trim();
  if (!model) return null;
  const key = openai
    ? { provider: "openai" as const, apiKey: openai }
    : gateway
      ? { provider: "gateway" as const, apiKey: gateway }
      : null;
  if (!key) return null;
  const daily = worstCaseDailySpend(model);
  if (!withinDailyCap(daily)) {
    if (offLogged !== model) {
      offLogged = model;
      console.warn(
        daily === undefined
          ? "Intake is off: INTAKE_MODEL has no price in the snapshot"
          : "Intake is off: INTAKE_MODEL costs more than the daily cap allows",
        loggable(model),
      );
    }
    return null;
  }
  return { ...key, model };
}

// Whether a day of worst-case calls fits the cap: exactly $0.45 does.
export const withinDailyCap = (daily: number | undefined): boolean =>
  daily !== undefined && daily <= MAX_DAILY_SPEND;

// INTAKE_MODEL as the "Intake is off" log may print it: a short model ID,
// or a fixed placeholder for anything else (a pasted key, a URL with a
// token, a multi-line value) so the log never carries a secret by mistake.
export const loggable = (model: string): string =>
  /^[\w.:/-]{1,80}$/.test(model) ? model : "(not a model ID)";

// The price snapshot's entry for an intake model ID; a gateway ID
// ("openai/gpt-6-luna") is looked up by the part after the slash. Undefined
// for a model the snapshot does not price.
export function modelPrice(modelId: string) {
  const id = modelId.slice(modelId.lastIndexOf("/") + 1);
  return snapshot.models.find((m) => m.id === id);
}

// The most one call can cost on `modelId` in US dollars: MAX_INPUT_TOKENS at
// the dearer of the input and cache-write prices (an automatic cache write
// can cost more than plain input), plus MAX_OUTPUT_TOKENS.
export function worstCaseCallCost(modelId: string): number | undefined {
  const m = modelPrice(modelId);
  return m && callCostOf(m);
}

// The same for a priced model entry (tests pass their own).
export function callCostOf(
  m: Pick<ModelPrice, "inputPerM" | "outputPerM" | "caching">,
): number {
  const inputPerM = Math.max(m.inputPerM, m.caching.writePerM ?? 0);
  return (
    (MAX_INPUT_TOKENS * inputPerM + MAX_OUTPUT_TOKENS * m.outputPerM) / 1e6
  );
}

// A day of worst-case calls on `modelId`: every call intake_all allows.
export function worstCaseDailySpend(modelId: string): number | undefined {
  const perCall = worstCaseCallCost(modelId);
  return perCall === undefined ? undefined : dailyOf(perCall);
}

// A day of calls at `perCall` each: every call intake_all allows.
export function dailyOf(perCall: number): number {
  const [{ requests }] = LIMITS_BY_KIND.intake_all.windows;
  return requests * perCall;
}

// One model call; returns the parsed object and the token usage the SDK
// reports. Throws on any failure; classifyIntakeError names it.
export async function runIntake(description: string, signal: AbortSignal) {
  const config = intakeConfig();
  if (!config) throw new Error("Intake is not configured");
  const { provider, apiKey, model } = config;

  const result = await generateText({
    model:
      provider === "openai"
        ? // baseURL pinned: the provider would otherwise take
          // OPENAI_BASE_URL from the environment and send the key there.
          createOpenAI({ apiKey, baseURL: OPENAI_BASE_URL })(model)
        : createGateway({ apiKey })(model),
    ...(provider === "openai" && {
      // OpenAI's reasoning models drop temperature unless reasoning is off
      // (@ai-sdk/openai openai-responses-language-model.ts), and reasoning
      // tokens would share the output cap and the ten seconds. A model that
      // cannot turn it off gets its lowest level
      // (ai docs/03-ai-sdk-core/26-reasoning.mdx).
      reasoning: "none" as const,
      providerOptions: {
        openai: {
          // No application state kept at OpenAI: the Responses API otherwise
          // keeps the request and response for 30 days. Abuse-monitoring
          // logs are not affected (OpenAI's "Data controls" guide).
          store: false,
          // The standard tier, the one the price snapshot lists; the
          // provider's default "auto" lets the project's settings choose.
          serviceTier: "default",
        } satisfies OpenAILanguageModelResponsesOptions,
      },
    }),
    instructions: INSTRUCTIONS,
    // The description is the user's message, never part of the instructions.
    messages: [{ role: "user", content: description }],
    output: Output.object({ schema: intakeOutputSchema }),
    temperature: 0,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    // A retry would double the spend and outlast the timeout.
    maxRetries: 0,
    abortSignal: signal,
  });
  // `unknown` on purpose: the caller validates again with normalize().
  const output: unknown = result.output;
  return { output, usage: result.usage };
}

export async function callIntake(
  description: string,
  signal: AbortSignal,
): Promise<unknown> {
  return (await runIntake(description, signal)).output;
}

const status = (error: unknown) =>
  typeof error === "object" && error !== null && "statusCode" in error
    ? error.statusCode
    : undefined;

// OpenAI's answer once a prepaid balance is spent: an error body whose code
// (and type) is "insufficient_quota". @ai-sdk/openai parses the body into
// APICallError's `data` (openai-error.ts) and treats that code as HTTP 429,
// not retryable (openai-stream-error.ts).
function quotaSpent(error: unknown): boolean {
  if (!APICallError.isInstance(error)) return false;
  const body = (error.data as { error?: { code?: unknown; type?: unknown } })
    ?.error;
  return (
    body?.code === "insufficient_quota" || body?.type === "insufficient_quota"
  );
}

export function classifyIntakeError(
  error: unknown,
): "timeout" | "budget_reached" | "invalid_output" | "gateway_error" {
  // Any HTTP answer from the gateway or OpenAI is thrown with `statusCode` (a
  // GatewayError subclass, or APICallError).
  const code = status(error);
  // An abort (ours, after ten seconds), a connection timeout inside fetch
  // (GatewayTimeoutError), or the gateway's own 408 or 504.
  const name = error instanceof Error ? error.name : undefined;
  if (
    name === "AbortError" ||
    name === "TimeoutError" ||
    name === "GatewayTimeoutError" ||
    code === 408 ||
    code === 504
  ) {
    return "timeout";
  }
  // 402: the gateway key's daily budget is spent. insufficient_quota: the
  // OpenAI key's prepaid balance is. Any other 429 (OpenAI's rate limit) is
  // a gateway_error.
  if (code === 402 || quotaSpent(error)) return "budget_reached";
  if (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error) ||
    JSONParseError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  ) {
    return "invalid_output";
  }
  return "gateway_error";
}
