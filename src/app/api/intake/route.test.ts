import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import text from "@/intake/fixtures/descriptions.json";
import supportBot from "@/intake/fixtures/support-bot.json";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));
// The model call is replaced; the error classifier stays real.
vi.mock("@/intake/call", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/intake/call")>()),
  callIntake: vi.fn(),
}));
// The limiters are replaced; clientIp stays real, so the key it gets is checked.
vi.mock("@/server/ratelimit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/ratelimit")>()),
  checkLimit: vi.fn(),
  checkIntakeAll: vi.fn(),
}));

const { callIntake } = await import("@/intake/call");
const { checkIntakeAll, checkLimit } = await import("@/server/ratelimit");
const actual =
  await vi.importActual<typeof import("@/server/ratelimit")>(
    "@/server/ratelimit",
  );
const route = await import("./route");

const call = vi.mocked(callIntake);
const limit = vi.mocked(checkLimit);
const total = vi.mocked(checkIntakeAll);
const URL = "http://localhost/api/intake";

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  route.POST(
    new Request(URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.7, 10.0.0.1",
        ...headers,
      },
      body,
    }),
  );
const describe_ = (description: string) =>
  post(JSON.stringify({ description }));
const read = async (response: Response) => ({
  status: response.status,
  body: await response.json(),
});

beforeEach(() => {
  vi.stubEnv("INTAKE_ENABLED", "true");
  // A priced model: an unpriced one, or one the daily cap cannot afford,
  // switches the intake off.
  vi.stubEnv("INTAKE_MODEL", "openai/gpt-6-luna");
  vi.stubEnv("AI_GATEWAY_API_KEY", "test-key-not-real");
  // The gateway key alone, whatever the shell exports.
  vi.stubEnv("OPENAI_API_KEY", "");
  limit.mockResolvedValue(true);
  total.mockResolvedValue(true);
  call.mockResolvedValue(structuredClone(supportBot));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("POST /api/intake wiring", () => {
  it("returns lines for a valid request, limited per IP under the intake kind", async () => {
    const response = await describe_(text["support-bot"]);
    const { status, body } = await read(response);
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.lines).toHaveLength(2);
    expect(limit).toHaveBeenCalledExactlyOnceWith("intake", "203.0.113.7");
    expect(call).toHaveBeenCalledOnce();
    expect(call.mock.calls[0][0]).toBe(text["support-bot"]);
  });

  it("marks every answer no-store", async () => {
    for (const response of [
      await describe_(text["support-bot"]),
      await post("not json"),
    ]) {
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("answers disabled when INTAKE_ENABLED is false, without the limiter or the model", async () => {
    vi.stubEnv("INTAKE_ENABLED", "false");
    expect(await read(await describe_("a support bot"))).toEqual({
      status: 200,
      body: { ok: false, reason: "disabled" },
    });
    expect(limit).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    ["INTAKE_MODEL", undefined],
    ["INTAKE_MODEL", ""],
    ["INTAKE_MODEL", "  \n"],
    ["AI_GATEWAY_API_KEY", undefined],
    ["AI_GATEWAY_API_KEY", ""],
    ["AI_GATEWAY_API_KEY", "   "],
  ])("answers disabled when %s is %j", async (name, value) => {
    vi.stubEnv(name, value);
    expect((await read(await describe_("a support bot"))).body).toEqual({
      ok: false,
      reason: "disabled",
    });
    expect(limit).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  it("answers rate_limited (429) when the limiter refuses, without the total or the model", async () => {
    limit.mockResolvedValue(false);
    expect(await read(await describe_("a support bot"))).toEqual({
      status: 429,
      body: { ok: false, reason: "rate_limited" },
    });
    expect(total).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  // The daily total for every visitor together (intake_all), checked after
  // the visitor's own two windows and before the model call.
  it("checks the visitor's intake limit, then the daily total, then calls the model", async () => {
    await describe_(text["support-bot"]);
    expect(limit).toHaveBeenCalledExactlyOnceWith("intake", "203.0.113.7");
    expect(total).toHaveBeenCalledExactlyOnceWith();
    const [visitor] = limit.mock.invocationCallOrder;
    const [all] = total.mock.invocationCallOrder;
    const [model] = call.mock.invocationCallOrder;
    expect(visitor).toBeLessThan(all ?? 0);
    expect(all).toBeLessThan(model ?? 0);
  });

  it("answers budget_reached (429) when the daily total refuses, without the model", async () => {
    total.mockResolvedValue(false);
    expect(await read(await describe_("a support bot"))).toEqual({
      status: 429,
      body: { ok: false, reason: "budget_reached" },
    });
    expect(call).not.toHaveBeenCalled();
  });

  it("fails closed on the daily total when no limiter is configured: no model call", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network in test"))),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    total.mockImplementation(actual.checkIntakeAll);
    expect(await read(await describe_("a support bot"))).toEqual({
      status: 429,
      body: { ok: false, reason: "budget_reached" },
    });
    expect(total).toHaveBeenCalledOnce();
    expect(call).not.toHaveBeenCalled();
  });

  it("answers empty (400) for a body that is not JSON, before the limiter", async () => {
    expect(await read(await post("description=hello"))).toEqual({
      status: 400,
      body: { ok: false, reason: "empty" },
    });
    expect(limit).not.toHaveBeenCalled();
  });

  it("exports POST only, so Next.js answers any other method with 405", () => {
    // route-handlers.md: "If an unsupported method is called, Next.js will
    // return a 405 Method Not Allowed response."
    const methods = ["GET", "HEAD", "PUT", "PATCH", "DELETE", "OPTIONS"];
    for (const method of methods) expect(route).not.toHaveProperty(method);
  });
});

describe("POST /api/intake content type", () => {
  const send = (type?: string) =>
    route.POST(
      new Request(URL, {
        method: "POST",
        headers: type === undefined ? {} : { "content-type": type },
        // Bytes, so that Request does not add a type of its own.
        body: new TextEncoder().encode(
          JSON.stringify({ description: text["support-bot"] }),
        ),
      }),
    );

  it.each([
    "text/plain",
    "application/x-www-form-urlencoded",
    "multipart/form-data; boundary=x",
    "application/jsonp",
    "text/plain; x=application/json",
    "application/json-seq",
    "application/json+x",
    "application/json, text/plain",
    undefined,
  ])("reads %s as not JSON, before the limiter and the model", async (type) => {
    const response = await send(type);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await read(response)).toEqual({
      status: 400,
      body: { ok: false, reason: "empty" },
    });
    expect(limit).not.toHaveBeenCalled();
    expect(total).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    "application/json; charset=utf-8",
    "Application/JSON",
  ])("accepts %s", async (type) => {
    expect((await send(type)).status).toBe(200);
    expect(call).toHaveBeenCalledOnce();
  });
});

describe("POST /api/intake with an OpenAI key", () => {
  it("calls the model with only OPENAI_API_KEY set, and answers disabled once it is blank", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("INTAKE_MODEL", "gpt-6-luna");
    expect((await read(await describe_(text["support-bot"]))).body.ok).toBe(
      true,
    );
    expect(call).toHaveBeenCalledOnce();

    // A model the daily cap cannot afford switches it off.
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("INTAKE_MODEL", "gpt-6.3-astra");
    expect((await read(await describe_("a support bot"))).body).toEqual({
      ok: false,
      reason: "disabled",
    });
    expect(call).toHaveBeenCalledOnce();

    vi.stubEnv("INTAKE_MODEL", "gpt-6-luna");
    vi.stubEnv("OPENAI_API_KEY", "  ");
    expect((await read(await describe_("a support bot"))).body).toEqual({
      ok: false,
      reason: "disabled",
    });
    expect(call).toHaveBeenCalledOnce();
  });
});

describe("POST /api/intake body size", () => {
  it("refuses a declared body over 16 KB with too_long (413) without reading it", async () => {
    const body = new ReadableStream<Uint8Array>({
      pull: () => {
        throw new Error("the body must not be read");
      },
    });
    const response = await route.POST(
      new Request(URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": "16385",
        },
        body,
        duplex: "half",
      } as RequestInit),
    );
    expect(await read(response)).toEqual({
      status: 413,
      body: { ok: false, reason: "too_long" },
    });
    expect(limit).not.toHaveBeenCalled();
  });

  it("stops reading an undeclared body once it passes 16 KB", async () => {
    let pulled = 0;
    let cancelled = false;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(1024).fill(32));
      },
      cancel() {
        cancelled = true;
      },
    });
    const response = await route.POST(
      new Request(URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: endless,
        duplex: "half",
      } as RequestInit),
    );
    expect(await read(response)).toEqual({
      status: 413,
      body: { ok: false, reason: "too_long" },
    });
    expect(cancelled).toBe(true);
    expect(pulled).toBeLessThanOrEqual(20);
    expect(limit).not.toHaveBeenCalled();
  });

  it("reads a normal body sent without a declared length", async () => {
    const bytes = new TextEncoder().encode(
      JSON.stringify({ description: text["support-bot"] }),
    );
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 20));
        controller.enqueue(bytes.slice(20));
        controller.close();
      },
    });
    const response = await route.POST(
      new Request(URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: stream,
        duplex: "half",
      } as RequestInit),
    );
    expect(response.status).toBe(200);
    expect(call.mock.calls[0][0]).toBe(text["support-bot"]);
  });
});
