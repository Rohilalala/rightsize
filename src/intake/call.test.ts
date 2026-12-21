// The SDK's own error classes are imported here only to build real instances
// for classifyIntakeError; call.ts stays the only source file that imports `ai`.
import {
  APICallError,
  JSONParseError,
  LoadAPIKeyError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  TypeValidationError,
} from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-20";
import text from "./fixtures/descriptions.json";
import supportBot from "./fixtures/support-bot.json";
import { buildPrompt, catalogueFor } from "./prompt";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));

const { callIntake, classifyIntakeError, MAX_OUTPUT_TOKENS } = await import(
  "./call"
);

const usage = {
  inputTokens: 900,
  inputTokenDetails: {
    noCacheTokens: 900,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  },
  outputTokens: 120,
  outputTokenDetails: { textTokens: 120, reasoningTokens: 0 },
  totalTokens: 1020,
};
const response = {
  id: "resp_1",
  timestamp: new Date(0),
  modelId: "test/model",
};

describe("classifyIntakeError with the SDK's error classes", () => {
  it.each([
    [
      "an AbortError",
      new DOMException("The operation was aborted.", "AbortError"),
    ],
    ["a TimeoutError", new DOMException("signal timed out", "TimeoutError")],
  ])("maps %s to timeout", (_, error) => {
    expect(classifyIntakeError(error)).toBe("timeout");
  });

  it("maps an APICallError with HTTP 402 to budget_reached", () => {
    const error = new APICallError({
      message: "Payment Required",
      url: "https://gateway.test/v4/ai/language-model",
      requestBodyValues: {},
      statusCode: 402,
    });
    expect(classifyIntakeError(error)).toBe("budget_reached");
  });

  it.each([
    408, 504,
  ])("maps an APICallError with HTTP %i to timeout", (statusCode) => {
    const error = new APICallError({
      message: "timed out",
      url: "https://gateway.test/v4/ai/language-model",
      requestBodyValues: {},
      statusCode,
    });
    expect(classifyIntakeError(error)).toBe("timeout");
  });

  it.each([
    401, 403, 429, 500, 503,
  ])("maps an APICallError with HTTP %i to gateway_error", (statusCode) => {
    const error = new APICallError({
      message: "failed",
      url: "https://gateway.test/v4/ai/language-model",
      requestBodyValues: {},
      statusCode,
    });
    expect(classifyIntakeError(error)).toBe("gateway_error");
  });

  it.each([
    [
      "NoObjectGeneratedError",
      new NoObjectGeneratedError({
        text: "{ not json",
        response,
        usage,
        finishReason: "length",
      }),
    ],
    ["NoOutputGeneratedError", new NoOutputGeneratedError()],
    [
      "JSONParseError",
      new JSONParseError({ text: "{ not json", cause: new SyntaxError("x") }),
    ],
    [
      "TypeValidationError",
      new TypeValidationError({ value: { lines: 3 }, cause: new Error("x") }),
    ],
  ])("maps %s to invalid_output", (_, error) => {
    expect(classifyIntakeError(error)).toBe("invalid_output");
  });

  it.each([
    ["a network failure", new TypeError("fetch failed")],
    ["a missing key", new LoadAPIKeyError({ message: "no key" })],
    ["a plain Error", new Error("boom")],
    ["a string", "boom"],
    ["undefined", undefined],
    ["a 402 that is not a number", { statusCode: "402" }],
  ])("maps %s to gateway_error", (_, error) => {
    expect(classifyIntakeError(error)).toBe("gateway_error");
  });
});

// callIntake against a stand-in for the gateway's HTTP endpoint: global fetch
// is replaced, so nothing leaves the process. This checks what the SDK sends
// and how it surfaces each HTTP answer; it says nothing about a real model.
describe("callIntake through the SDK, with fetch replaced", () => {
  type Sent = { url: string; body: Record<string, unknown>; headers: Headers };
  const sent: Sent[] = [];
  let answer: (signal: AbortSignal | undefined) => Promise<Response>;

  const json = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  const modelReply = (output: unknown) =>
    json(200, {
      content: [{ type: "text", text: JSON.stringify(output) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: {
          total: 900,
          noCache: 900,
          cacheRead: 0,
          cacheWrite: 0,
        },
        outputTokens: { total: 120, text: 120, reasoning: 0 },
      },
      warnings: [],
    });
  const gatewayError = (status: number, type: string) =>
    json(status, { error: { message: `secret detail ${status}`, type } });

  const run = (signal = new AbortController().signal) =>
    callIntake(text["support-bot"], signal).then(
      (output) => ({ ok: true as const, output }),
      (error: unknown) => ({ ok: false as const, error }),
    );

  beforeEach(() => {
    sent.length = 0;
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-key-not-real");
    vi.stubEnv("INTAKE_MODEL", "test/small-model");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push({
          url: String(input),
          body: JSON.parse(String(init?.body)),
          headers: new Headers(init?.headers),
        });
        return answer(init?.signal ?? undefined);
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns the parsed object, sending one request with the fixed settings", async () => {
    answer = modelReply(supportBot);
    const result = await run();
    expect(result).toEqual({ ok: true, output: supportBot });

    expect(sent).toHaveLength(1);
    const [{ url, body, headers }] = sent;
    expect(url).toMatch(/^https:\/\/ai-gateway\.vercel\.sh\/.*language-model$/);
    expect(headers.get("authorization")).toBe("Bearer test-key-not-real");
    expect(headers.get("ai-language-model-id")).toBe("test/small-model");
    expect(body.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(body.temperature).toBe(0);
    expect(body.responseFormat).toMatchObject({ type: "json" });

    // The system prompt is the catalogue prompt alone; the description
    // travels only as the user's message.
    const prompt = body.prompt as { role: string; content: unknown }[];
    expect(prompt.map((m) => m.role)).toEqual(["system", "user"]);
    expect(prompt[0].content).toBe(buildPrompt(catalogueFor(snapshot)));
    expect(JSON.stringify(prompt[1].content)).toContain(text["support-bot"]);
  });

  it("caps output at 1,500 tokens", () => {
    expect(MAX_OUTPUT_TOKENS).toBe(1500);
  });

  // The daily total (intake_all in server/ratelimit.ts) is sized on at most
  // 20,000 input tokens a call, assuming no more tokens than UTF-8 bytes.
  // Worst case: 2,000 characters of three bytes each.
  it("sends under 20,000 bytes of prompt, description and output schema", async () => {
    answer = modelReply(supportBot);
    await callIntake("€".repeat(2000), new AbortController().signal);
    const [{ body }] = sent;
    const prompt = body.prompt as { content: unknown }[];
    const bytes = (v: unknown) =>
      Buffer.byteLength(typeof v === "string" ? v : JSON.stringify(v));
    const total =
      bytes(prompt[0]?.content) +
      bytes("€".repeat(2000)) +
      bytes((body.responseFormat as { schema: unknown }).schema);
    expect(bytes("€".repeat(2000))).toBe(6000);
    expect(JSON.stringify(prompt[1]?.content)).toContain("€".repeat(2000));
    expect(total).toBeLessThan(20_000);
  });

  it("surfaces the gateway's HTTP 402 as budget_reached, without a retry", async () => {
    answer = gatewayError(402, "insufficient_funds");
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(result.error).toMatchObject({ statusCode: 402 });
    expect(classifyIntakeError(result.error)).toBe("budget_reached");
    expect(sent).toHaveLength(1);
  });

  it.each([
    [403, "forbidden"],
    [429, "rate_limit_exceeded"],
    [500, "internal_server_error"],
    [503, "service_unavailable"],
  ])("surfaces HTTP %i (%s) as gateway_error after exactly one attempt", async (status, type) => {
    answer = gatewayError(status, type);
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(result.error).toMatchObject({ statusCode: status });
    expect(classifyIntakeError(result.error)).toBe("gateway_error");
    expect(sent).toHaveLength(1);
  });

  it.each([
    [504, "internal_server_error"],
    [408, "timeout_error"],
  ])("surfaces the gateway's HTTP %i (%s) as timeout", async (status, type) => {
    answer = gatewayError(status, type);
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(result.error).toMatchObject({ statusCode: status });
    expect(classifyIntakeError(result.error)).toBe("timeout");
    expect(sent).toHaveLength(1);
  });

  it("surfaces HTTP 401 as gateway_error (generateText rewraps it without a status)", async () => {
    // ai/src/prompt/wrap-gateway-error.ts replaces GatewayAuthenticationError
    // with a plain Error that has no statusCode.
    answer = gatewayError(401, "authentication_error");
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(result.error).toMatchObject({ name: "GatewayAuthenticationError" });
    expect(classifyIntakeError(result.error)).toBe("gateway_error");
    expect(sent).toHaveLength(1);
  });

  it("surfaces a network failure as gateway_error after one attempt", async () => {
    answer = async () => {
      throw new TypeError("fetch failed");
    };
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(classifyIntakeError(result.error)).toBe("gateway_error");
    expect(sent).toHaveLength(1);
  });

  it("surfaces a connection timeout inside fetch as timeout", async () => {
    answer = async () => {
      throw Object.assign(new Error("Headers Timeout Error"), {
        code: "UND_ERR_HEADERS_TIMEOUT",
      });
    };
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(classifyIntakeError(result.error)).toBe("timeout");
  });

  it.each([
    ["text that is not JSON", "Sure! Here are the lines you asked for."],
    ["JSON of the wrong shape", { lines: "two" }],
  ])("surfaces %s as invalid_output", async (_, reply) => {
    answer = json(200, {
      content: [
        {
          type: "text",
          text: typeof reply === "string" ? reply : JSON.stringify(reply),
        },
      ],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    });
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    expect(NoObjectGeneratedError.isInstance(result.error)).toBe(true);
    expect(classifyIntakeError(result.error)).toBe("invalid_output");
  });

  it("passes the abort signal to the request and surfaces an abort as timeout", async () => {
    answer = (signal) =>
      new Promise((_, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason));
      });
    const controller = new AbortController();
    const pending = run(controller.signal);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    controller.abort();
    const result = await pending;
    if (result.ok) throw new Error("expected a failure");
    expect(classifyIntakeError(result.error)).toBe("timeout");
  });

  it.each([
    ["AI_GATEWAY_API_KEY", ""],
    ["AI_GATEWAY_API_KEY", "   "],
    ["INTAKE_MODEL", ""],
    ["INTAKE_MODEL", " \n"],
  ])("refuses to call when %s is %j (no fallback to other credentials)", async (name, value) => {
    vi.stubEnv(name, value);
    const result = await run();
    expect(result.ok).toBe(false);
    expect(sent).toHaveLength(0);
  });
});
