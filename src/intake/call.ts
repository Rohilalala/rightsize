/**
 * The one place the app calls a language model (and the only source file that
 * imports `ai`).
 *
 * Cost bound:
 * - Per call: input is at most the system prompt plus 2,000 characters of
 *   description; output is at most MAX_OUTPUT_TOKENS; one attempt (retries
 *   off); ten seconds (respond.ts aborts the call).
 * - Per visitor: 5 calls a minute and 20 a day (server/ratelimit.ts, fails
 *   closed).
 * - Every visitor together: 400 calls a day (intake_all in
 *   server/ratelimit.ts, fails closed; its comment has the arithmetic).
 * - Overall: the gateway key carries a hard daily budget of $4, set when the
 *   key is created and enforced by the gateway before a request starts, so
 *   the $5/day ceiling holds even if every other guard failed. The key is
 *   passed explicitly: with no key the SDK would fall back to the
 *   deployment's OIDC token, which that budget does not cover.
 */
import "server-only";
import {
  createGateway,
  generateText,
  JSONParseError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  TypeValidationError,
} from "ai";
import { snapshot } from "@/data/snapshots/2026-12-20";
import { buildPrompt, catalogueFor } from "./prompt";
import { intakeOutputSchema } from "./schema";

// Ten lines of about 120 tokens each, with headroom.
export const MAX_OUTPUT_TOKENS = 1500;

const INSTRUCTIONS = buildPrompt(catalogueFor(snapshot));

// One model call; returns the parsed object and the token usage the SDK
// reports. Throws on any failure; classifyIntakeError names it.
export async function runIntake(description: string, signal: AbortSignal) {
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const modelId = process.env.INTAKE_MODEL?.trim();
  if (!apiKey || !modelId) throw new Error("Intake is not configured");

  const result = await generateText({
    model: createGateway({ apiKey })(modelId),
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

export function classifyIntakeError(
  error: unknown,
): "timeout" | "budget_reached" | "invalid_output" | "gateway_error" {
  // Any HTTP answer from the gateway is thrown with `statusCode` (a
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
  // 402: the key's daily budget is spent.
  if (code === 402) return "budget_reached";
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
