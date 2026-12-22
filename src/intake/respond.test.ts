import { afterEach, describe, expect, it, vi } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-22";
import text from "./fixtures/descriptions.json";
import fullyStated from "./fixtures/fully-stated.json";
import supportBot from "./fixtures/support-bot.json";
import {
  type IntakeDeps,
  type IntakeFailure,
  MAX_DESCRIPTION,
  respond,
  TIMEOUT_MS,
} from "./respond";

const modelIds = snapshot.models.map((m) => m.id);
type Classified = ReturnType<IntakeDeps["classify"]>;

function deps(over: Partial<IntakeDeps> = {}) {
  return {
    enabled: true,
    allow: vi.fn(async () => true),
    allowTotal: vi.fn(async () => true),
    call: vi.fn(
      async (_d: string, _s: AbortSignal): Promise<unknown> =>
        structuredClone(supportBot),
    ),
    modelIds,
    named: () => modelIds,
    classify: vi.fn((_e: unknown): Classified => "gateway_error"),
    ...over,
  };
}

const failed = (reason: IntakeFailure, status = 200) => ({
  status,
  body: { ok: false, reason },
});

// Failures are logged on purpose; keep the output clean and check what was logged.
const spyOnConsole = () =>
  (["error", "warn", "log", "info", "debug"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => {}),
  );

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("constants", () => {
  it("are the documented limits", () => {
    expect(MAX_DESCRIPTION).toBe(2000);
    expect(TIMEOUT_MS).toBe(10_000);
  });
});

describe("respond: the request body", () => {
  it.each([
    null,
    undefined,
    "a support bot",
    42,
    [],
    {},
    { description: 5 },
    { description: null },
  ])("answers %j with empty (400) without calling anything", async (body) => {
    const d = deps();
    expect(await respond(body, d)).toEqual(failed("empty", 400));
    expect(d.allow).not.toHaveBeenCalled();
    expect(d.call).not.toHaveBeenCalled();
  });

  it("treats a whitespace-only description as empty", async () => {
    const d = deps();
    expect(await respond({ description: " \n\t " }, d)).toEqual(
      failed("empty", 400),
    );
    expect(d.call).not.toHaveBeenCalled();
  });

  it("refuses 2,001 characters with too_long (413) before the limiter or the model", async () => {
    const d = deps();
    expect(await respond({ description: "a".repeat(2001) }, d)).toEqual(
      failed("too_long", 413),
    );
    expect(d.allow).not.toHaveBeenCalled();
    expect(d.call).not.toHaveBeenCalled();
  });

  it("accepts exactly 2,000 characters, counted after trimming", async () => {
    const d = deps();
    const description = "a".repeat(2000);
    const result = await respond({ description: `  ${description}\n` }, d);
    expect(result.status).toBe(200);
    expect(d.call).toHaveBeenCalledOnce();
    expect(vi.mocked(d.call).mock.calls[0][0]).toBe(description);
  });
});

describe("respond: guards before the model", () => {
  it("answers disabled without using the limiter or the model", async () => {
    const d = deps({ enabled: false });
    expect(await respond({ description: text["support-bot"] }, d)).toEqual(
      failed("disabled"),
    );
    expect(d.allow).not.toHaveBeenCalled();
    expect(d.call).not.toHaveBeenCalled();
  });

  it("answers rate_limited (429) without the total or the model", async () => {
    const d = deps({ allow: vi.fn(async () => false) });
    expect(await respond({ description: text["support-bot"] }, d)).toEqual(
      failed("rate_limited", 429),
    );
    expect(d.allow).toHaveBeenCalledOnce();
    expect(d.allowTotal).not.toHaveBeenCalled();
    expect(d.call).not.toHaveBeenCalled();
  });

  // The total for every visitor together is charged only once the visitor's
  // own windows allowed the call, and only then is the model reached.
  it("checks the visitor's limit, then the total, then calls the model", async () => {
    const d = deps();
    expect(
      (await respond({ description: text["support-bot"] }, d)).status,
    ).toBe(200);
    const [visitor] = vi.mocked(d.allow).mock.invocationCallOrder;
    const [total] = vi.mocked(d.allowTotal).mock.invocationCallOrder;
    const [model] = vi.mocked(d.call).mock.invocationCallOrder;
    expect(visitor).toBeLessThan(total ?? 0);
    expect(total).toBeLessThan(model ?? 0);
  });

  it("answers budget_reached (429) when the daily total refuses, without the model", async () => {
    const d = deps({ allowTotal: vi.fn(async () => false) });
    expect(await respond({ description: text["support-bot"] }, d)).toEqual(
      failed("budget_reached", 429),
    );
    expect(d.allow).toHaveBeenCalledOnce();
    expect(d.allowTotal).toHaveBeenCalledOnce();
    expect(d.call).not.toHaveBeenCalled();
  });
});

describe("respond: the model call", () => {
  it("gives up after 10 seconds with timeout, aborting the signal it passed", async () => {
    vi.useFakeTimers();
    spyOnConsole();
    const d = deps({ call: vi.fn(() => new Promise<unknown>(() => {})) });
    let settled = false;
    const pending = respond({ description: text["support-bot"] }, d).finally(
      () => {
        settled = true;
      },
    );

    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    const signal = vi.mocked(d.call).mock.calls[0][1];
    expect(signal.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual(failed("timeout"));
    expect(signal.aborted).toBe(true);
    expect(d.classify).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    "timeout",
    "budget_reached",
    "invalid_output",
    "gateway_error",
  ] as const)("maps a thrown error classified as %s to that reason (200)", async (reason) => {
    spyOnConsole();
    const error = new Error("boom");
    const d = deps({
      call: vi.fn(async () => {
        throw error;
      }),
      classify: vi.fn((): Classified => reason),
    });
    expect(await respond({ description: text["support-bot"] }, d)).toEqual(
      failed(reason),
    );
    expect(d.classify).toHaveBeenCalledExactlyOnceWith(error);
  });

  it("clears its timer when the call settles first", async () => {
    vi.useFakeTimers();
    await respond({ description: text["support-bot"] }, deps());
    expect(vi.getTimerCount()).toBe(0);
  });

  // A bad key, a rejected schema, an unknown model and a rate limit all
  // answer gateway_error; the status and the provider's code tell them apart
  // in the log.
  it("logs the HTTP status and the provider's error code with the reason", async () => {
    const [error] = spyOnConsole();
    const d = deps({
      call: vi.fn(async () => {
        throw Object.assign(new Error("Incorrect API key sk-abc for acme"), {
          statusCode: 401,
          data: { error: { code: "invalid_api_key", message: "sk-abc" } },
        });
      }),
    });
    await respond({ description: text["support-bot"] }, d);
    expect(error).toHaveBeenCalledExactlyOnceWith(
      "Intake call failed",
      "gateway_error",
      401,
      "invalid_api_key",
    );
  });

  it.each([
    ["a code with spaces", 429, "insufficient quota for acme"],
    ["a code with a newline", 429, "rate_limit\nInjected log line"],
    ["a code holding an address", 400, "owner@example.com"],
    ["a code holding a URL", 400, "https://attacker.example/x"],
    ["a code too long to be a code", 400, "a".repeat(65)],
    ["a code that is not a string", 400, { nested: "sk-abc" }],
    ["a status that is not a number", "429 sk-abc", "rate_limit_exceeded"],
    ["a status out of range", 1e9, "rate_limit_exceeded"],
  ])("logs %s only as far as it is a plain token", async (_, statusCode, code) => {
    const [error] = spyOnConsole();
    const d = deps({
      call: vi.fn(async () => {
        throw Object.assign(new Error("boom"), {
          statusCode,
          data: { error: { code } },
        });
      }),
    });
    await respond({ description: text["support-bot"] }, d);
    const args = error?.mock.calls[0] ?? [];
    expect(args.slice(0, 2)).toEqual(["Intake call failed", "gateway_error"]);
    for (const extra of args.slice(2))
      expect([400, 429, "rate_limit_exceeded"]).toContain(extra);
    expect(JSON.stringify(args)).not.toMatch(
      /acme|Injected|example|sk-abc|aaaa|\\n/,
    );
  });

  it("never returns or logs the text of a thrown error", async () => {
    const spies = spyOnConsole();
    const secret = "sk_live_9f8e7d6c at 203.0.113.99 quota for team acme";
    const d = deps({
      call: vi.fn(async () => {
        throw Object.assign(new Error(secret), {
          responseBody: secret,
          cause: new Error(secret),
        });
      }),
    });
    const result = await respond({ description: text["support-bot"] }, d);
    expect(result).toEqual(failed("gateway_error"));
    expect(JSON.stringify(result)).not.toContain("sk_live");
    const logged = spies.flatMap((s) => s.mock.calls.flat().map(String));
    expect(logged.join("\n")).not.toMatch(/sk_live|203\.0\.113|acme|boom/);
    expect(logged.length).toBeGreaterThan(0); // a fixed line is logged
  });
});

describe("respond: the model's output", () => {
  it("returns draft lines for a valid recorded output", async () => {
    const d = deps();
    const result = await respond({ description: text["support-bot"] }, d);
    expect(result.status).toBe(200);
    if (!result.body.ok) throw new Error(result.body.reason);
    expect(result.body.lines.map((l) => l.label)).toEqual([
      "Support bot",
      "Nightly job that tags tickets",
    ]);
  });

  it("checks numbers against the visitor's own (trimmed) text", async () => {
    const tokens = (description: string) =>
      respond(
        { description },
        deps({ call: vi.fn(async () => structuredClone(fullyStated)) }),
      ).then((r) => {
        if (!r.body.ok) throw new Error(r.body.reason);
        return r.body.lines[0].inferred.filter((k) => k.endsWith("Tokens"));
      });

    // The description states 12k in and 900 out: nothing to check.
    expect(await tokens(`\n  ${text["fully-stated"]}  \n`)).toEqual([]);
    // The same output read from a text that never says those numbers.
    expect(await tokens(text["support-bot"])).toEqual([
      "inputTokens",
      "outputTokens",
    ]);
  });

  it.each([
    ["garbage text", "here are your lines!"],
    ["a wrong shape", { lines: [{ label: 3 }] }],
    ["null", null],
  ])("answers invalid_output for %s", async (_, output) => {
    const d = deps({ call: vi.fn(async () => output) });
    expect(await respond({ description: text["support-bot"] }, d)).toEqual(
      failed("invalid_output"),
    );
  });

  it("answers no_workload for zero lines", async () => {
    const d = deps({ call: vi.fn(async () => ({ lines: [] })) });
    expect(await respond({ description: "hello" }, d)).toEqual(
      failed("no_workload"),
    );
  });
});
