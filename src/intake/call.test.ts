import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createOpenAI } from "@ai-sdk/openai";
// The SDK's own error classes are imported here only to build real instances
// for classifyIntakeError; call.ts stays the only source file that imports a
// model SDK (the last test here checks).
import {
  APICallError,
  createGateway,
  JSONParseError,
  LoadAPIKeyError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  TypeValidationError,
} from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-22";
import text from "./fixtures/descriptions.json";
import supportBot from "./fixtures/support-bot.json";
import { buildPrompt, catalogueFor } from "./prompt";
import { intakeOutputSchema } from "./schema";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));
// Both provider factories stay real; the spies record what call.ts built.
vi.mock("@ai-sdk/openai", async (importOriginal) => {
  const real = await importOriginal<typeof import("@ai-sdk/openai")>();
  return { ...real, createOpenAI: vi.fn(real.createOpenAI) };
});
vi.mock("ai", async (importOriginal) => {
  const real = await importOriginal<typeof import("ai")>();
  return { ...real, createGateway: vi.fn(real.createGateway) };
});

const {
  callCostOf,
  callIntake,
  classifyIntakeError,
  dailyOf,
  intakeConfig,
  loggable,
  MAX_DAILY_SPEND,
  MAX_INPUT_TOKENS,
  MAX_OUTPUT_TOKENS,
  withinDailyCap,
} = await import("./call");
const openaiFactory = vi.mocked(createOpenAI);
const gatewayFactory = vi.mocked(createGateway);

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
    // The gateway path, whatever the shell exports.
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-key-not-real");
    vi.stubEnv("INTAKE_MODEL", "openai/gpt-6-luna");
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
    expect(headers.get("ai-language-model-id")).toBe("openai/gpt-6-luna");
    expect(body.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(body.temperature).toBe(0);
    expect(body.responseFormat).toMatchObject({ type: "json" });
    // OpenAI-only settings stay off the gateway path.
    expect(JSON.stringify(body)).not.toMatch(
      /"store"|"reasoning"|"service_?[tT]ier"/,
    );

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
    expect(total).toBeLessThan(MAX_INPUT_TOKENS);
    expect(MAX_INPUT_TOKENS).toBe(20_000);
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

describe("which provider runIntake builds", () => {
  type Sent = { url: string; body: Record<string, unknown>; headers: Headers };
  const sent: Sent[] = [];
  const run = () =>
    callIntake("a support bot", new AbortController().signal).then(
      () => "ok",
      () => "failed",
    );

  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    sent.length = 0;
    openaiFactory.mockClear();
    gatewayFactory.mockClear();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const name of [
      "OPENAI_API_KEY",
      "OPENAI_BASE_URL",
      "AI_GATEWAY_API_KEY",
      "INTAKE_MODEL",
    ])
      vi.stubEnv(name, undefined);
    // Any answer will do: only the request is looked at.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push({
          url: String(input),
          body: JSON.parse(String(init?.body)),
          headers: new Headers(init?.headers),
        });
        return new Response("{}", { status: 500 });
      }),
    );
  });

  afterEach(() => {
    warn.mockRestore();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    [
      "only an OpenAI key",
      { OPENAI_API_KEY: "sk-test", INTAKE_MODEL: "gpt-6-luna" },
      { provider: "openai", apiKey: "sk-test", model: "gpt-6-luna" },
    ],
    [
      "an OpenAI key and model padded with whitespace",
      { OPENAI_API_KEY: " sk-test \n", INTAKE_MODEL: " gpt-6-luna\n" },
      { provider: "openai", apiKey: "sk-test", model: "gpt-6-luna" },
    ],
    [
      "only a gateway key",
      { AI_GATEWAY_API_KEY: "gw-test", INTAKE_MODEL: "openai/gpt-6-luna" },
      { provider: "gateway", apiKey: "gw-test", model: "openai/gpt-6-luna" },
    ],
    [
      "both keys (OpenAI wins)",
      {
        OPENAI_API_KEY: "sk-test",
        AI_GATEWAY_API_KEY: "gw-test",
        INTAKE_MODEL: "gpt-6-luna",
      },
      { provider: "openai", apiKey: "sk-test", model: "gpt-6-luna" },
    ],
    [
      "a blank OpenAI key and a gateway key",
      {
        OPENAI_API_KEY: "   ",
        AI_GATEWAY_API_KEY: "gw-test",
        INTAKE_MODEL: "openai/gpt-6-luna",
      },
      { provider: "gateway", apiKey: "gw-test", model: "openai/gpt-6-luna" },
    ],
    ["no key", { INTAKE_MODEL: "gpt-6-luna" }, null],
    [
      "blank keys",
      { OPENAI_API_KEY: "", AI_GATEWAY_API_KEY: " \n", INTAKE_MODEL: "x" },
      null,
    ],
    [
      "keys but a blank model",
      {
        OPENAI_API_KEY: "sk-test",
        AI_GATEWAY_API_KEY: "gw",
        INTAKE_MODEL: " ",
      },
      null,
    ],
    // The deployed model, not only the one .env.example suggests, must fit
    // the daily cap: 138 × worstCaseCallCost within $0.45.
    [
      "an OpenAI model the price snapshot does not have",
      { OPENAI_API_KEY: "sk-test", INTAKE_MODEL: "gpt-unknown" },
      null,
    ],
    [
      "an OpenAI model the daily cap cannot afford",
      { OPENAI_API_KEY: "sk-test", INTAKE_MODEL: "gpt-6.3-astra" },
      null,
    ],
    [
      "a gateway model the price snapshot does not have",
      { AI_GATEWAY_API_KEY: "gw-test", INTAKE_MODEL: "test/small-model" },
      null,
    ],
    [
      "a gateway model the daily cap cannot afford",
      { AI_GATEWAY_API_KEY: "gw-test", INTAKE_MODEL: "openai/gpt-6.3-astra" },
      null,
    ],
  ])("with %s, intakeConfig is %j", (_, env, want) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    expect(intakeConfig()).toEqual(want);
  });

  it("says once why a model switches the intake off, naming only the model", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    for (const [model, why] of [
      [
        "gpt-4o",
        "Intake is off: INTAKE_MODEL costs more than the daily cap allows",
      ],
      [
        "gpt-4o-unknown",
        "Intake is off: INTAKE_MODEL has no price in the snapshot",
      ],
    ]) {
      warn.mockClear();
      vi.stubEnv("INTAKE_MODEL", model);
      expect(intakeConfig()).toBe(null);
      expect(intakeConfig()).toBe(null);
      expect(warn).toHaveBeenCalledExactlyOnceWith(why, model);
    }
  });

  it("prints INTAKE_MODEL in that line only when it looks like a model ID", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    for (const [model, shown] of [
      // Each differs from the last model logged (once per model per process).
      ["gpt-5o-unknown", "gpt-5o-unknown"],
      ["openai/gpt-5o-unknown", "openai/gpt-5o-unknown"],
      ["sk-proj-abc def", "(not a model ID)"],
      ["https://example.com/?token=x&y=z", "(not a model ID)"],
      ["line one\nline two", "(not a model ID)"],
      ["x".repeat(81), "(not a model ID)"],
    ]) {
      warn.mockClear();
      vi.stubEnv("INTAKE_MODEL", model);
      expect(intakeConfig()).toBe(null);
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        "Intake is off: INTAKE_MODEL has no price in the snapshot",
        shown,
      );
    }
    expect(loggable("gpt-6-luna")).toBe("gpt-6-luna");
  });

  it("allows a model whose day of worst-case calls costs exactly $0.45, and none above", () => {
    expect(withinDailyCap(0.45)).toBe(true);
    expect(withinDailyCap(0.450_000_001)).toBe(false);
    expect(withinDailyCap(undefined)).toBe(false);
    // A priced fixture model on each side of the boundary: output-only
    // prices, so a call costs MAX_OUTPUT_TOKENS × outputPerM.
    const priced = (outputPerM: number) => ({
      inputPerM: 0,
      outputPerM,
      caching: { kind: "none" as const },
    });
    const atCap = MAX_DAILY_SPEND / dailyOf(1) / (MAX_OUTPUT_TOKENS / 1e6);
    const under = callCostOf(priced(atCap * (1 - 1e-9)));
    const over = callCostOf(priced(atCap * (1 + 1e-9)));
    expect(dailyOf(under)).toBeCloseTo(0.45, 9);
    expect(withinDailyCap(dailyOf(under))).toBe(true);
    expect(withinDailyCap(dailyOf(over))).toBe(false);
  });

  it("builds nothing and sends nothing for a model the cap cannot afford", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("INTAKE_MODEL", "gpt-6.3-astra");
    expect(await run()).toBe("failed");
    expect(openaiFactory).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);
  });

  it("calls OpenAI directly with the key passed explicitly and the bare model ID", async () => {
    vi.stubEnv("OPENAI_API_KEY", " sk-test-not-real \n");
    vi.stubEnv("AI_GATEWAY_API_KEY", "gw-test");
    vi.stubEnv("INTAKE_MODEL", "gpt-6-luna");
    await run();
    // The trimmed value reaching the factory shows call.ts read and passed
    // it; the SDK reading OPENAI_API_KEY itself would get it untrimmed.
    expect(openaiFactory).toHaveBeenCalledExactlyOnceWith({
      apiKey: "sk-test-not-real",
      baseURL: "https://api.openai.com/v1",
    });
    expect(gatewayFactory).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("https://api.openai.com/v1/responses");
    expect(sent[0]?.headers.get("authorization")).toBe(
      "Bearer sk-test-not-real",
    );
    expect(sent[0]?.body.model).toBe("gpt-6-luna");
  });

  // @ai-sdk/openai reads OPENAI_BASE_URL itself when no baseURL is given
  // (openai-provider.ts); set on a host or in a shell, the key would go there.
  it("sends the key to api.openai.com whatever OPENAI_BASE_URL says", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("INTAKE_MODEL", "gpt-6-luna");
    vi.stubEnv("OPENAI_BASE_URL", "https://attacker.example/v1");
    await run();
    expect(sent).toHaveLength(1);
    expect(new URL(sent[0]?.url ?? "").host).toBe("api.openai.com");
  });

  it("calls the gateway with its key passed explicitly when there is no OpenAI key", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "gw-test");
    vi.stubEnv("INTAKE_MODEL", "openai/gpt-6-luna");
    await run();
    expect(gatewayFactory).toHaveBeenCalledExactlyOnceWith({
      apiKey: "gw-test",
    });
    expect(openaiFactory).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toMatch(/^https:\/\/ai-gateway\.vercel\.sh\//);
    expect(sent[0]?.headers.get("ai-language-model-id")).toBe(
      "openai/gpt-6-luna",
    );
  });

  it("builds nothing and sends nothing without a key", async () => {
    vi.stubEnv("INTAKE_MODEL", "gpt-6-luna");
    expect(await run()).toBe("failed");
    expect(openaiFactory).not.toHaveBeenCalled();
    expect(gatewayFactory).not.toHaveBeenCalled();
    expect(sent).toHaveLength(0);
  });
});

// callIntake against a stand-in for OpenAI's Responses API: global fetch is
// replaced, so nothing leaves the process. It checks what the SDK and
// @ai-sdk/openai send and how each HTTP answer surfaces; it says nothing about
// a real model.
describe("callIntake against OpenAI, with fetch replaced", () => {
  type Sent = { url: string; body: Record<string, unknown>; headers: Headers };
  type Node = {
    type?: unknown;
    properties?: Record<string, Node>;
    required?: string[];
    additionalProperties?: unknown;
    items?: Node;
    anyOf?: Node[];
  };
  const sent: Sent[] = [];
  let answer: (signal: AbortSignal | undefined) => Promise<Response>;

  const json = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  const modelReply = (reply: string) =>
    json(200, {
      id: "resp_1",
      created_at: 0,
      model: "gpt-6-luna",
      output: [
        {
          type: "message",
          role: "assistant",
          id: "msg_1",
          content: [{ type: "output_text", text: reply, annotations: [] }],
        },
      ],
      usage: { input_tokens: 900, output_tokens: 120 },
    });
  // OpenAI's error body (the shape @ai-sdk/openai parses, openai-error.ts).
  const openaiError = (status: number, code: string | null, type: string) =>
    json(status, {
      error: { message: `secret detail ${status}`, type, param: null, code },
    });

  const run = (
    description = text["support-bot"],
    signal = new AbortController().signal,
  ) =>
    callIntake(description, signal).then(
      (output) => ({ ok: true as const, output }),
      (error: unknown) => ({ ok: false as const, error }),
    );
  const failure = async () => {
    const result = await run();
    if (result.ok) throw new Error("expected a failure");
    return result.error;
  };

  beforeEach(() => {
    sent.length = 0;
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("INTAKE_MODEL", "gpt-6-luna");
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
    answer = modelReply(JSON.stringify(supportBot));
    expect(await run()).toEqual({ ok: true, output: supportBot });

    expect(sent).toHaveLength(1);
    const [{ body }] = sent;
    expect(body.temperature).toBe(0);
    expect(body.max_output_tokens).toBe(MAX_OUTPUT_TOKENS);
    // Reasoning off, so temperature is kept and no reasoning tokens share
    // the output cap.
    expect(body.reasoning).toEqual({ effort: "none" });
    // OpenAI is asked not to keep the request and response as application
    // state (the Responses API keeps it 30 days otherwise).
    expect(body.store).toBe(false);
    // The standard tier, the one the price snapshot lists; "auto" lets the
    // project's settings pick another.
    expect(body.service_tier).toBe("default");
    // The system prompt is the catalogue prompt alone; the description
    // travels only as the user's message.
    const input = body.input as { role: string; content: unknown }[];
    expect(input.map((m) => m.role)).toEqual(["developer", "user"]);
    expect(input[0]?.content).toBe(buildPrompt(catalogueFor(snapshot)));
    expect(JSON.stringify(input[1]?.content)).toContain(text["support-bot"]);
  });

  // Strict structured outputs (on by default in @ai-sdk/openai) need an
  // object at the root, every property listed as required, no others
  // allowed, a nullable value as a union with null ("null" in a type array,
  // or an anyOf branch), and no allOf (OpenAI's guide, "Supported schemas":
  // https://developers.openai.com/api/docs/guides/structured-outputs). This
  // reads the schema exactly as it is sent, after the SDK's Zod conversion
  // and the provider's normalisation, and holds it to the same Zod schema
  // normalize() validates with.
  it("sends the output schema as strict JSON Schema that OpenAI's strict mode accepts", async () => {
    answer = modelReply(JSON.stringify(supportBot));
    await run();
    const format = (sent[0]?.body.text as { format: Record<string, unknown> })
      .format;
    expect(format).toMatchObject({ type: "json_schema", strict: true });
    const schema = format.schema as Node;
    expect(schema.type).toBe("object");

    const objects: Node[] = [];
    const walk = (node: Node) => {
      if (node.type === "object") objects.push(node);
      for (const child of [
        ...Object.values(node.properties ?? {}),
        ...(node.items ? [node.items] : []),
        ...(node.anyOf ?? []),
      ])
        walk(child);
    };
    walk(schema);
    expect(objects).toHaveLength(2); // the result and one line
    for (const object of objects) {
      expect(object.additionalProperties).toBe(false);
      expect([...(object.required ?? [])].sort()).toEqual(
        Object.keys(object.properties ?? {}).sort(),
      );
    }

    const line = schema.properties?.lines?.items?.properties ?? {};
    const zodLine = intakeOutputSchema.shape.lines.element.shape;
    expect(Object.keys(line).sort()).toEqual(Object.keys(zodLine).sort());
    for (const [key, field] of Object.entries(zodLine)) {
      const nullable = field.safeParse(null).success;
      const types = (node?: Node) => [node?.type].flat();
      const unionWithNull = [line[key], ...(line[key]?.anyOf ?? [])].some(
        (node) => types(node).includes("null"),
      );
      expect(unionWithNull, key).toBe(nullable);
    }
    expect(JSON.stringify(schema)).not.toMatch(
      /"(propertyNames|allOf|oneOf|\$ref|patternProperties)"/,
    );
  });

  // The same bound as the gateway test above, on what reaches OpenAI.
  it("sends under MAX_INPUT_TOKENS bytes of prompt, description and output schema", async () => {
    answer = modelReply(JSON.stringify(supportBot));
    await run("€".repeat(2000));
    const [{ body }] = sent;
    const input = body.input as { content: unknown }[];
    const bytes = (v: unknown) =>
      Buffer.byteLength(typeof v === "string" ? v : JSON.stringify(v));
    const format = (body.text as { format: { schema: unknown } }).format;
    expect(JSON.stringify(input[1]?.content)).toContain("€".repeat(2000));
    expect(
      bytes(input[0]?.content) + bytes("€".repeat(2000)) + bytes(format.schema),
    ).toBeLessThan(MAX_INPUT_TOKENS);
  });

  it.each([
    [429, "insufficient_quota", "insufficient_quota", "budget_reached"],
    [429, null, "insufficient_quota", "budget_reached"],
    [429, "rate_limit_exceeded", "requests", "gateway_error"],
    [401, "invalid_api_key", "invalid_request_error", "gateway_error"],
    [
      403,
      "unsupported_country_region_territory",
      "request_forbidden",
      "gateway_error",
    ],
    [404, "model_not_found", "invalid_request_error", "gateway_error"],
    [500, "server_error", "server_error", "gateway_error"],
    [503, null, "server_error", "gateway_error"],
    [504, null, "timeout", "timeout"],
  ])("maps HTTP %i (code %s, type %s) to %s after exactly one attempt", async (status, code, type, reason) => {
    answer = openaiError(status, code, type);
    const error = await failure();
    expect(error).toMatchObject({ statusCode: status });
    expect(classifyIntakeError(error)).toBe(reason);
    expect(sent).toHaveLength(1);
  });

  it("maps a 429 with no error body to gateway_error", async () => {
    answer = async () => new Response("", { status: 429 });
    expect(classifyIntakeError(await failure())).toBe("gateway_error");
  });

  it("maps a network failure to gateway_error after one attempt", async () => {
    answer = async () => {
      throw new TypeError("fetch failed", { cause: new Error("ECONNRESET") });
    };
    expect(classifyIntakeError(await failure())).toBe("gateway_error");
    expect(sent).toHaveLength(1);
  });

  it.each([
    ["text that is not JSON", "Sure! Here are the lines you asked for."],
    ["JSON of the wrong shape", JSON.stringify({ lines: "two" })],
  ])("maps %s to invalid_output", async (_, reply) => {
    answer = modelReply(reply);
    const error = await failure();
    expect(NoObjectGeneratedError.isInstance(error)).toBe(true);
    expect(classifyIntakeError(error)).toBe("invalid_output");
  });

  it("passes the abort signal to the request and maps an abort to timeout", async () => {
    answer = (signal) =>
      new Promise((_, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason));
      });
    const controller = new AbortController();
    const pending = run(undefined, controller.signal);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    controller.abort();
    const result = await pending;
    if (result.ok) throw new Error("expected a failure");
    expect(classifyIntakeError(result.error)).toBe("timeout");
  });
});

describe("model SDK imports", () => {
  // The repo rule: one file calls a model. A source file (not a test) that
  // imports `ai`, an `ai/…` subpath or any `@ai-sdk/` package anywhere else,
  // by import, dynamic import, export … from or require, fails this.
  const sdk =
    /(?:\bfrom|\bimport|\brequire)\s*\(?\s*["'](?:ai(?:\/[^"']*)?|@ai-sdk\/[^"']+)["']/;

  it.each([
    ['import { generateText } from "ai";', true],
    ["import 'ai';", true],
    ['const m = await import("ai");', true],
    ['import { useChat } from "ai/react";', true],
    ['export { streamText } from "ai/rsc";', true],
    ['const { generateText } = require("ai");', true],
    ["const openai = require('@ai-sdk/openai');", true],
    ['import { createOpenAI } from "@ai-sdk/openai";', true],
    ['import { aim } from "aim";', false],
    ['import { callIntake } from "@/intake/call";', false],
    ['import x from "ai-sdk-lookalike";', false],
    ['const label = "ai";', false],
  ])("the scan reads %s as an SDK import: %s", (line, imports) => {
    expect(sdk.test(line)).toBe(imports);
  });

  it("come from src/intake/call.ts alone", () => {
    const root = process.cwd();
    const files = ["src", "scripts"].flatMap((dir) =>
      readdirSync(join(root, dir), { recursive: true, encoding: "utf8" }).map(
        (file) => join(dir, file),
      ),
    );
    const importers = files.filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !/\.test\.tsx?$/.test(file) &&
        sdk.test(readFileSync(join(root, file), "utf8")),
    );
    expect(importers).toEqual(["src/intake/call.ts"]);
  });
});
