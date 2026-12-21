import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkLimitWith,
  clientIp,
  LIMITS_BY_KIND,
  type Limiter,
  type LimitKind,
} from "./ratelimit";

// `server-only` is resolved by Next.js itself and is not installed as a
// package, so Vitest gets an empty stand-in.
vi.mock("server-only", () => ({}));

const IP = "1.2.3.4";

const allows = () => ({ limit: vi.fn(async () => ({ success: true })) });
const refuses = () => ({ limit: vi.fn(async () => ({ success: false })) });
// Shaped like an UpstashError, whose message quotes the command and its key.
const throws = (): Limiter => ({
  limit: (key) => {
    throw new Error(`ERR redis down, command was: ["evalsha","${key}"]`);
  },
});
const rejects = (): Limiter => ({
  limit: () => Promise.reject(new Error("redis down")),
});
const hangs = (): Limiter => ({ limit: () => new Promise(() => {}) });

// Errors are logged on purpose in the failure cases; keep the output clean
// and let the test check what was logged.
const silenceErrors = () =>
  vi.spyOn(console, "error").mockImplementation(() => {});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("checkLimitWith", () => {
  it.each<LimitKind>([
    "intake",
    "report",
    "lead",
  ])("allows %s when every window allows, keyed by kind and IP", async (kind) => {
    const limiters = LIMITS_BY_KIND[kind].windows.map(allows);
    expect(await checkLimitWith(kind, IP, limiters)).toBe(true);
    for (const limiter of limiters) {
      expect(limiter.limit).toHaveBeenCalledExactlyOnceWith(`${kind}:${IP}`);
    }
  });

  it("blocks intake when the per-minute window refuses, still counting the daily window", async () => {
    const minute = refuses();
    const day = allows();
    expect(await checkLimitWith("intake", IP, [minute, day])).toBe(false);
    expect(minute.limit).toHaveBeenCalledExactlyOnceWith("intake:1.2.3.4");
    expect(day.limit).toHaveBeenCalledExactlyOnceWith("intake:1.2.3.4");
  });

  it("blocks intake when the daily window refuses", async () => {
    expect(await checkLimitWith("intake", IP, [allows(), refuses()])).toBe(
      false,
    );
  });

  it("blocks intake when a limiter throws, logging once without the IP", async () => {
    const error = silenceErrors();
    expect(await checkLimitWith("intake", IP, [throws(), allows()])).toBe(
      false,
    );
    expect(error).toHaveBeenCalledOnce();
    expect(String(error.mock.calls)).not.toContain(IP);
  });

  it("blocks intake when a limiter rejects", async () => {
    const error = silenceErrors();
    expect(await checkLimitWith("intake", IP, [allows(), rejects()])).toBe(
      false,
    );
    expect(error).toHaveBeenCalledOnce();
  });

  it("blocks intake when rate limiting is not configured", async () => {
    expect(await checkLimitWith("intake", IP, null)).toBe(false);
  });

  it("allows a report when its limiter throws", async () => {
    const error = silenceErrors();
    expect(await checkLimitWith("report", IP, [throws()])).toBe(true);
    expect(error).toHaveBeenCalledOnce();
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

  it.each([
    ["intake", false],
    ["report", true],
  ] as const)("gives up on a limiter that never answers after 1,500 ms: %s → %s", async (kind, expected) => {
    vi.useFakeTimers();
    const error = silenceErrors();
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
    });
  });
});

describe("clientIp", () => {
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
