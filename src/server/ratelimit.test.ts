import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkEmailToWith,
  checkLimitWith,
  clientIp,
  LIMITS_BY_KIND,
  type Limiter,
  type LimitKind,
  limiterOptions,
  recipientKey,
} from "./ratelimit";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));

const IP = "1.2.3.4";
const IP_KINDS = ["intake", "report", "lead", "email_ip"] as const;
const EMAIL_KINDS = ["email_ip", "email_to", "email_all"] as const;
const KINDS: LimitKind[] = [...IP_KINDS, "email_to", "email_all", "intake_all"];
type Result = { success: boolean };

const allows = () => ({
  limit: vi.fn(async (): Promise<Result> => ({ success: true })),
});
const refuses = () => ({
  limit: vi.fn(async (): Promise<Result> => ({ success: false })),
});
const answers = (result: unknown): Limiter => ({
  limit: async () => result as Result,
});
const throws = (): Limiter => ({
  limit: () => {
    throw new Error("redis down");
  },
});
const rejects = (error: unknown = new Error("redis down")): Limiter => ({
  limit: () => Promise.reject(error),
});
const hangs = (): Limiter => ({ limit: () => new Promise(() => {}) });

// Errors are logged on purpose in the failure cases; keep the output clean
// and let the test check what was logged.
const spyOnErrors = () =>
  vi.spyOn(console, "error").mockImplementation(() => {});
const logged = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.flat().map(String).join("\n");

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("checkLimitWith", () => {
  it.each(
    IP_KINDS,
  )("allows %s when every window allows, keyed by kind and IP", async (kind) => {
    const limiters = LIMITS_BY_KIND[kind].windows.map(allows);
    expect(await checkLimitWith(kind, IP, limiters)).toBe(true);
    for (const limiter of limiters) {
      expect(limiter.limit).toHaveBeenCalledExactlyOnceWith(`${kind}:${IP}`);
    }
  });

  it("blocks intake at the per-minute window without using up the per-day window", async () => {
    const minute = refuses();
    const day = allows();
    expect(await checkLimitWith("intake", IP, [minute, day])).toBe(false);
    expect(minute.limit).toHaveBeenCalledExactlyOnceWith("intake:1.2.3.4");
    expect(day.limit).not.toHaveBeenCalled();
  });

  it("blocks intake when the per-day window refuses after the per-minute window allowed", async () => {
    const minute = allows();
    const day = refuses();
    expect(await checkLimitWith("intake", IP, [minute, day])).toBe(false);
    expect(minute.limit).toHaveBeenCalledExactlyOnceWith("intake:1.2.3.4");
    expect(day.limit).toHaveBeenCalledExactlyOnceWith("intake:1.2.3.4");
  });

  it.each([
    { success: "false" },
    {},
  ])("treats %j as a refusal", async (result) => {
    expect(await checkLimitWith("intake", IP, [answers(result)])).toBe(false);
  });

  it("blocks intake when a limiter throws, logging the kind and error class", async () => {
    const error = spyOnErrors();
    expect(await checkLimitWith("intake", IP, [throws(), allows()])).toBe(
      false,
    );
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]).toContain("intake");
    expect(error.mock.calls[0]).toContain("Error");
  });

  it("blocks intake when a limiter rejects", async () => {
    const error = spyOnErrors();
    expect(await checkLimitWith("intake", IP, [allows(), rejects()])).toBe(
      false,
    );
    expect(error).toHaveBeenCalledOnce();
  });

  it.each([
    ["UpstashError", "UpstashError"],
    ["Error at 203.0.113.99", "Error"],
    ["https://default:pw@eu1-fake.upstash.io", "Error"],
  ])("logs no error text, and the error name %j as %j", async (name, expected) => {
    const error = spyOnErrors();
    const failure = Object.assign(
      new Error(
        'ERR quota exceeded, command was: [["evalsha","rl:intake:198.51.100.23:1"],' +
          '["evalsha","rl:intake:203.0.113.99:1"]] auth AXtok_live_9f8e7d6c',
      ),
      { name },
    );
    expect(
      await checkLimitWith("report", "198.51.100.23", [rejects(failure)]),
    ).toBe(true);
    expect(error.mock.calls).toEqual([
      ["Rate limit check failed", "report", expected],
    ]);
    const text = logged(error);
    for (const secret of [
      "198.51.100.23",
      "203.0.113.99",
      "tok_live_9f8e7d6c",
      "eu1-fake",
    ]) {
      expect(text).not.toContain(secret);
    }
  });

  it("handles a synchronous throw in a later window like a rejection, leaving no timer", async () => {
    vi.useFakeTimers();
    const error = spyOnErrors();
    expect(await checkLimitWith("intake", IP, [allows(), throws()])).toBe(
      false,
    );
    expect(vi.getTimerCount()).toBe(0);
    expect(error).toHaveBeenCalledOnce();
  });

  it("blocks intake when rate limiting is not configured", async () => {
    expect(await checkLimitWith("intake", IP, null)).toBe(false);
  });

  it("allows a report when its limiter throws", async () => {
    const error = spyOnErrors();
    expect(await checkLimitWith("report", IP, [throws()])).toBe(true);
    expect(error).toHaveBeenCalledOnce();
  });

  // An empty list checks nothing: a fail-closed kind must refuse it, as it
  // refuses an unconfigured limiter.
  it.each([
    ["intake", false],
    ["email_ip", false],
    ["intake_all", false],
    ["report", true],
  ] as const)("with no limiters at all, %s answers %s", async (kind, expected) => {
    expect(await checkLimitWith(kind, IP, [])).toBe(expected);
  });

  it("allows a report when rate limiting is not configured", async () => {
    expect(await checkLimitWith("report", IP, null)).toBe(true);
  });

  it("blocks a report when its window refuses", async () => {
    expect(await checkLimitWith("report", IP, [refuses()])).toBe(false);
  });

  it("allows a lead when rate limiting is not configured", async () => {
    expect(await checkLimitWith("lead", IP, null)).toBe(true);
  });

  it("blocks a lead when its window refuses", async () => {
    expect(await checkLimitWith("lead", IP, [refuses()])).toBe(false);
  });

  it.each(
    EMAIL_KINDS,
  )("blocks %s when rate limiting is not configured", async (kind) => {
    expect(await checkLimitWith(kind, "k", null)).toBe(false);
  });

  it.each(EMAIL_KINDS)("blocks %s when its limiter throws", async (kind) => {
    const error = spyOnErrors();
    expect(await checkLimitWith(kind, "k", [throws()])).toBe(false);
    expect(error.mock.calls).toEqual([
      ["Rate limit check failed", kind, "Error"],
    ]);
  });

  // The AI helper's total for every visitor together fails closed too: a
  // call that cannot be counted is not made.
  it("blocks intake_all when rate limiting is not configured or its limiter throws", async () => {
    expect(await checkLimitWith("intake_all", "all", null)).toBe(false);
    const error = spyOnErrors();
    expect(await checkLimitWith("intake_all", "all", [throws()])).toBe(false);
    expect(error.mock.calls).toEqual([
      ["Rate limit check failed", "intake_all", "Error"],
    ]);
  });

  it.each([
    ["intake", false],
    ["report", true],
    ["email_ip", false],
    ["email_to", false],
    ["email_all", false],
    ["intake_all", false],
  ] as const)("gives up on a limiter that never answers after 1,500 ms: %s → %s", async (kind, expected) => {
    vi.useFakeTimers();
    const error = spyOnErrors();
    let settled = false;
    const result = checkLimitWith(
      kind,
      IP,
      LIMITS_BY_KIND[kind].windows.map(hangs),
    ).finally(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(1499);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    expect(await result).toBe(expected);
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]).toContain(kind);
    expect(error.mock.calls[0]).toContain("timeout");
  });
});

describe("checkLimit with the real limiters", () => {
  // A fresh module each time, because the limiters are cached in it.
  const freshCheckLimit = async () => {
    vi.resetModules();
    return (await import("./ratelimit")).checkLimit;
  };
  const fetchGuard = vi.fn(() => Promise.reject(new Error("network in test")));

  beforeEach(() => {
    fetchGuard.mockClear();
    vi.stubGlobal("fetch", fetchGuard);
  });

  it.each([
    ["both", undefined, undefined],
    ["the token", "https://eu1-fake.upstash.io", undefined],
    ["the URL", "", "tok_secret_123"],
  ])("blocks intake and allows reports and leads when %s is missing, warning once per process", async (_, url, token) => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", url);
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", token);
    const error = spyOnErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const checkLimit = await freshCheckLimit();
    await expect(checkLimit("intake", IP)).resolves.toBe(false);
    await expect(checkLimit("report", IP)).resolves.toBe(true);
    await expect(checkLimit("lead", IP)).resolves.toBe(true);
    await expect(checkLimit("email_ip", IP)).resolves.toBe(false);
    const { checkEmailTo, checkIntakeAll } = await import("./ratelimit");
    await expect(checkEmailTo("ana@example.com")).resolves.toBe(false);
    await expect(checkIntakeAll()).resolves.toBe(false);
    await expect(checkLimit("intake", IP)).resolves.toBe(false);
    expect(warn.mock.calls).toEqual([
      [
        "Rate limiting is not configured: AI intake and report emails are blocked; report and lead limits are off.",
      ],
    ]);
    expect(error).not.toHaveBeenCalled();
    expect(fetchGuard).not.toHaveBeenCalled();
  });

  it("does not warn about configuration when both variables are set", async () => {
    vi.useFakeTimers();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://eu1-fake.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok_secret_123");
    const error = spyOnErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const checkLimit = await freshCheckLimit();
    // The stubbed fetch refuses, so the check fails closed; only the
    // configuration warning matters here.
    const result = checkLimit("intake", IP);
    await vi.advanceTimersByTimeAsync(1500);
    await expect(result).resolves.toBe(false);
    expect(warn).not.toHaveBeenCalled();
    expect(error.mock.calls.flat().map(String).join("\n")).not.toContain(
      "not configured",
    );
  });

  // What the Upstash client would send, read from the first request (the
  // stubbed network refuses it, so the check then fails closed).
  it("counts every visitor's AI helper calls under one key, 116 a day, in intake_all's own limiter", async () => {
    vi.useFakeTimers();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://eu1-fake.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok_secret_123");
    const sent: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        sent.push(String(init?.body));
        throw new Error("network in test");
      }),
    );
    spyOnErrors();
    vi.resetModules();
    const { checkIntakeAll } = await import("./ratelimit");
    const result = checkIntakeAll();
    await vi.advanceTimersByTimeAsync(1500);
    await expect(result).resolves.toBe(false);
    const [command] = JSON.parse(sent[0] ?? "[]") as unknown[][];
    // evalsha, script, key count, window key, limit, window in ms, cost
    expect(String(command?.[3])).toMatch(
      /^rightsize:ratelimit:intake_all:86400s:intake_all:all:\d+$/,
    );
    expect(command?.[4]).toBe(116);
    expect(command?.[5]).toBe(86_400_000);
  });

  // The library remembers a refusal in the process until the window ends, so
  // the next window must really have its allowance back.
  it("a process that refused in one window allows again in the next", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T12:00:00Z"));
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://eu1-fake.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok_secret_123");
    // Counts as the library's two window scripts do, told apart by their
    // number of keys (fixed: one; sliding: current and previous).
    const counts = new Map<string, number>();
    const count = (key: string) => counts.get(key) ?? 0;
    const add = (key: string) => {
      counts.set(key, count(key) + 1);
      return count(key);
    };
    const run = (c: (string | number)[]) => {
      if (Number(c[2]) === 1) return [add(String(c[3])), Number(c[4])];
      const [current, previous] = [String(c[3]), String(c[4])];
      const [limit, now, window] = [c[5], c[6], c[7]].map(Number);
      const carried = Math.floor(
        count(previous) * (1 - (now % window) / window),
      );
      if (carried + count(current) >= limit) return [-1, limit];
      return [limit - carried - add(current), limit];
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        const commands = JSON.parse(String(init?.body));
        return Response.json(
          commands.map((c: (string | number)[]) => ({ result: run(c) })),
        );
      }),
    );
    const checkLimit = await freshCheckLimit();
    for (let i = 0; i < 5; i++)
      await expect(checkLimit("email_ip", IP)).resolves.toBe(true);
    await expect(checkLimit("email_ip", IP)).resolves.toBe(false);
    // The whole allowance is back, not one request.
    vi.setSystemTime(new Date("2026-12-23T00:00:01Z"));
    for (let i = 0; i < 5; i++)
      await expect(checkLimit("email_ip", IP)).resolves.toBe(true);
  });

  it.each([
    [
      "a pasted redis URL with a password",
      "rediss://default:s3cret-pw@eu1-fake.upstash.io:6379",
    ],
    ["a URL with a trailing newline", "https://eu1-fake.upstash.io\n"],
  ])("treats %s as not configured, logging once without the URL or token", async (_, url) => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", url);
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok_secret_123");
    const error = spyOnErrors();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const checkLimit = await freshCheckLimit();

    await expect(checkLimit("intake", IP)).resolves.toBe(false);
    await expect(checkLimit("report", IP)).resolves.toBe(true);
    await expect(checkLimit("lead", IP)).resolves.toBe(true);

    expect(error).toHaveBeenCalledOnce();
    const text = `${logged(error)}\n${logged(warn)}`;
    for (const secret of ["eu1-fake", "s3cret-pw", "tok_secret_123"]) {
      expect(text).not.toContain(secret);
    }
    expect(fetchGuard).not.toHaveBeenCalled();
  });
});

describe("limiterOptions", () => {
  const all = KINDS.flatMap((kind) => limiterOptions(kind));

  it("gives every kind and window its own prefix", () => {
    const prefixes = all.map((options) => options.prefix);
    expect(prefixes).toHaveLength(8);
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });

  it("gives the email kinds one daily window each, with their own prefix", () => {
    expect(limiterOptions("email_ip")).toEqual([
      {
        requests: 5,
        window: "86400 s",
        prefix: "rightsize:ratelimit:email_ip:86400s",
        timeout: 0,
      },
    ]);
    expect(limiterOptions("email_to")).toEqual([
      {
        requests: 3,
        window: "86400 s",
        prefix: "rightsize:ratelimit:email_to:86400s",
        timeout: 0,
      },
    ]);
    expect(limiterOptions("email_all")).toEqual([
      {
        requests: 90,
        window: "86400 s",
        prefix: "rightsize:ratelimit:email_all:86400s",
        timeout: 0,
      },
    ]);
  });

  it("turns the library's own fail-open timeout off for every limiter", () => {
    for (const options of all) expect(options.timeout).toBe(0);
  });

  it.each(
    KINDS,
  )("matches LIMITS_BY_KIND for %s, shortest window first", (kind) => {
    const { windows } = LIMITS_BY_KIND[kind];
    expect(
      limiterOptions(kind).map(({ requests, window }) => ({
        requests,
        window,
      })),
    ).toEqual(
      windows.map(({ requests, seconds }) => ({
        requests,
        window: `${seconds} s`,
      })),
    );
    const seconds = windows.map((w) => w.seconds);
    expect(seconds).toEqual([...seconds].sort((a, b) => a - b));
  });
});

describe("LIMITS_BY_KIND", () => {
  it("has the documented limits", () => {
    expect(LIMITS_BY_KIND).toEqual({
      intake: {
        windows: [
          { requests: 5, seconds: 60 },
          { requests: 20, seconds: 86_400 },
        ],
        failClosed: true,
      },
      report: {
        windows: [{ requests: 20, seconds: 3_600 }],
        failClosed: false,
      },
      lead: { windows: [{ requests: 5, seconds: 3_600 }], failClosed: false },
      email_ip: {
        windows: [{ requests: 5, seconds: 86_400 }],
        failClosed: true,
      },
      email_to: {
        windows: [{ requests: 3, seconds: 86_400 }],
        failClosed: true,
      },
      email_all: {
        windows: [{ requests: 90, seconds: 86_400 }],
        failClosed: true,
      },
      intake_all: {
        windows: [{ requests: 116, seconds: 86_400 }],
        failClosed: true,
      },
    });
  });
});

// intake_all is sized so a day of worst-case calls costs at most $0.45 on
// the model .env.example suggests, priced from the snapshot the product shows.
// A price change, a new suggested model, a longer prompt bound or a higher
// output cap fails this until the daily total is lowered to fit.
describe("intake_all's size", () => {
  it("keeps a day of worst-case calls on the suggested model within $0.45", async () => {
    const { MAX_DAILY_SPEND, worstCaseCallCost } = await import(
      "@/intake/call"
    );
    expect(MAX_DAILY_SPEND).toBe(0.45);
    const env = readFileSync(new URL("../../.env.example", import.meta.url));
    const model = /^INTAKE_MODEL=(\S+)$/m.exec(String(env))?.[1] ?? "";
    const perCall = worstCaseCallCost(model);
    if (perCall === undefined) throw new Error(`${model} is not priced`);
    const [{ requests }] = LIMITS_BY_KIND.intake_all.windows;
    expect(requests * perCall).toBeLessThanOrEqual(MAX_DAILY_SPEND);
    // The figures the comment at intake_all states (gpt-6-luna on the
    // 2026-12-20 snapshot), so it cannot go stale silently.
    expect(perCall).toBeCloseTo(0.003875, 10);
  });
});

describe("clientIp", () => {
  const ipOf = (forwarded: string) =>
    clientIp(new Headers({ "x-forwarded-for": forwarded }));

  // One IPv6 customer is usually given a whole /64 and can rotate through it,
  // so IPv6 is keyed by its first four groups.
  it("keys two IPv6 addresses in one /64 alike", () => {
    expect(ipOf("2001:db8:abcd:12::1")).toBe("2001:db8:abcd:12::/64");
    expect(ipOf("2001:db8:abcd:12:ffff:ffff:ffff:9")).toBe(
      "2001:db8:abcd:12::/64",
    );
  });

  it("keys IPv6 addresses in different /64s apart", () => {
    expect(ipOf("2001:db8:abcd:13::1")).not.toBe(ipOf("2001:db8:abcd:12::1"));
    expect(ipOf("2001:db8::1")).not.toBe(ipOf("2001:db9::1"));
  });

  it.each([
    ["::1", "0:0:0:0::/64"],
    ["::", "0:0:0:0::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["2001:0db8:0000:0000:0000:0000:0000:0001", "2001:db8:0:0::/64"],
    ["2001:DB8:ABCD:12::1", "2001:db8:abcd:12::/64"],
    ["fe80::1%eth0", "fe80:0:0:0::/64"],
    ["1:2:3:4:5:6:7:8", "1:2:3:4::/64"],
    ["1:2:3:4:5:6::", "1:2:3:4::/64"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["::ffff:203.0.113.7%eth0", "203.0.113.7"],
    ["::FFFF:CB00:7107", "203.0.113.7"],
    ["0:0:0:0:0:ffff:203.0.113.7", "203.0.113.7"],
    ["203.0.113.7", "203.0.113.7"],
    ["not-an-ip", "not-an-ip"],
  ])("keys %j as %j", (ip, key) => {
    expect(ipOf(ip)).toBe(key);
  });

  it("gives a compressed and an expanded spelling of one address one key", () => {
    expect(ipOf("2001:db8:0:0:1::5")).toBe(
      ipOf("2001:0DB8:0000:0000:0001:0000:0000:0005"),
    );
  });

  it("keys the /64 from x-real-ip too", () => {
    expect(clientIp(new Headers({ "x-real-ip": "2001:db8:abcd:12::7" }))).toBe(
      "2001:db8:abcd:12::/64",
    );
  });

  it("takes the first x-forwarded-for entry", () => {
    expect(
      clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })),
    ).toBe("203.0.113.7");
  });

  it("trims the first x-forwarded-for entry", () => {
    expect(
      clientIp(new Headers({ "x-forwarded-for": "  203.0.113.7  ,10.0.0.1" })),
    ).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.4" }))).toBe(
      "198.51.100.4",
    );
  });

  it("returns unknown when neither header is present", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("falls through an empty x-forwarded-for", () => {
    expect(
      clientIp(
        new Headers({ "x-forwarded-for": "", "x-real-ip": "198.51.100.4" }),
      ),
    ).toBe("198.51.100.4");
    expect(clientIp(new Headers({ "x-forwarded-for": " " }))).toBe("unknown");
  });
});

describe("report email limits", () => {
  const ADDRESS = "Secret.Person@Example.COM";
  const recorder = (steps: string[] = [], success = true) => {
    const keys: string[] = [];
    const limiter: Limiter = {
      limit: async (key) => {
        keys.push(key);
        steps.push(key.split(":")[0] ?? "");
        return { success };
      },
    };
    return { keys, limiter };
  };
  const sha = (s: string) => createHash("sha256").update(s).digest("hex");

  it("keys a recipient by the SHA-256 hex of the trimmed, lower-cased address", () => {
    const key = recipientKey(`  ${ADDRESS}\n`);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(sha("secret.person@example.com"));
    expect(recipientKey("secret.person@example.com")).toBe(key);
  });

  it.each([
    ["a.b+x@googlemail.com", "ab@gmail.com"],
    ["A.B@GMail.com", "ab@gmail.com"],
    ["user+1@example.com", "user+2@example.com"],
    ["user+news@example.com", "user@example.com"],
  ])("gives %j and %j one recipient key", (a, b) => {
    expect(recipientKey(a)).toBe(recipientKey(b));
  });

  it.each([
    ["a.b@example.com", "ab@example.com"],
    ["ab@gmail.com", "ab@gmail.co"],
    ["user@example.com", "user@example.org"],
  ])("gives %j and %j different keys", (a, b) => {
    expect(recipientKey(a)).not.toBe(recipientKey(b));
  });

  it("never puts the address, or its parts, in the key", () => {
    for (const address of ["a.b+x@googlemail.com", "user+1@example.com"]) {
      const key = recipientKey(address);
      expect(key).toMatch(/^[0-9a-f]{64}$/);
      for (const part of ["user", "gmail", "example", "a.b"])
        expect(key).not.toContain(part);
    }
  });

  // The client's own limit (email_ip) is checkLimit's; leads.ts charges it
  // before looking anything up. checkEmailTo covers recipient, then total.
  it("checks the recipient, then the daily total, never with the address", async () => {
    const steps: string[] = [];
    const to = recorder(steps);
    const all = recorder(steps);
    expect(
      await checkEmailToWith(ADDRESS, {
        email_to: [to.limiter],
        email_all: [all.limiter],
      }),
    ).toBe(true);
    expect(steps).toEqual(["email_to", "email_all"]);
    expect(to.keys).toEqual([`email_to:${recipientKey(ADDRESS)}`]);
    expect(all.keys).toEqual(["email_all:all"]);
    expect([...to.keys, ...all.keys].join(" ").toLowerCase()).not.toContain(
      "secret.person",
    );
  });

  it("a refused recipient uses none of the daily total", async () => {
    const all = allows();
    expect(
      await checkEmailToWith(ADDRESS, {
        email_to: [refuses()],
        email_all: [all],
      }),
    ).toBe(false);
    expect(all.limit).not.toHaveBeenCalled();
  });

  it("a refused daily total refuses the email", async () => {
    expect(
      await checkEmailToWith(ADDRESS, {
        email_to: [allows()],
        email_all: [refuses()],
      }),
    ).toBe(false);
  });

  it("refuses when rate limiting is not configured", async () => {
    expect(await checkEmailToWith(ADDRESS, null)).toBe(false);
  });

  it.each([
    "email_to",
    "email_all",
  ] as const)("refuses when the %s limiter is unavailable or throws", async (kind) => {
    const error = spyOnErrors();
    const working = () => ({ email_to: [allows()], email_all: [allows()] });
    expect(
      await checkEmailToWith(ADDRESS, { ...working(), [kind]: null }),
    ).toBe(false);
    expect(
      await checkEmailToWith(ADDRESS, { ...working(), [kind]: [throws()] }),
    ).toBe(false);
    expect(error).toHaveBeenCalledOnce();
  });

  it("refuses when a limiter fails, and no log holds the address", async () => {
    const error = spyOnErrors();
    const failure = new Error(`ERR evalsha email_to ${ADDRESS}`);
    const all = allows();
    expect(
      await checkEmailToWith(ADDRESS, {
        email_to: [rejects(failure)],
        email_all: [all],
      }),
    ).toBe(false);
    expect(all.limit).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnce();
    expect(logged(error).toLowerCase()).not.toContain("secret.person");
  });
});
