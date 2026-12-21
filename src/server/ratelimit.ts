/**
 * Per-IP rate limits (Upstash Redis, sliding window).
 *
 * - intake (AI endpoint, every call costs money): 5 per minute AND 20 per day.
 *   Fails CLOSED: if Upstash is unconfigured, errors, or takes over 1,500 ms,
 *   the request is blocked (the manual form still works).
 * - report creation: 20 per hour. Fails OPEN (allowed) on the same problems.
 * - lead form: 5 per hour. Fails OPEN.
 *
 * A request is allowed only if every window for its kind allows it.
 */
import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type LimitKind = "intake" | "report" | "lead";

export const LIMITS_BY_KIND: Record<
  LimitKind,
  { windows: { requests: number; seconds: number }[]; failClosed: boolean }
> = {
  intake: {
    windows: [
      { requests: 5, seconds: 60 },
      { requests: 20, seconds: 86_400 },
    ],
    failClosed: true,
  },
  report: { windows: [{ requests: 20, seconds: 3_600 }], failClosed: false },
  lead: { windows: [{ requests: 5, seconds: 3_600 }], failClosed: false },
};

export interface Limiter {
  limit(key: string): Promise<{ success: boolean }>;
}

const TIMEOUT_MS = 1_500;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`no answer within ${TIMEOUT_MS} ms`)),
      TIMEOUT_MS,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function checkLimitWith(
  kind: LimitKind,
  ip: string,
  limiters: Limiter[] | null,
): Promise<boolean> {
  const { failClosed } = LIMITS_BY_KIND[kind];
  if (!limiters) return !failClosed;
  const key = `${kind}:${ip}`;
  try {
    // Every window is called, even once one refuses: a refused attempt still
    // counts toward the longer windows, so a client retrying past the
    // per-minute block uses up its daily budget too.
    const results = await Promise.all(
      limiters.map((limiter) => withTimeout(limiter.limit(key))),
    );
    return results.every((result) => result.success);
  } catch (error) {
    // Upstash error messages quote the whole Redis command (Lua script and
    // keys, so the IP): log the message only, IP replaced first, then cut.
    const detail = (error instanceof Error ? error.message : String(error))
      .replaceAll(ip, "<ip>")
      .slice(0, 200);
    console.error(
      `Rate limit check for ${kind} failed (${detail}); ${failClosed ? "blocking" : "allowing"} the request.`,
    );
    return !failClosed;
  }
}

// Built on first use, never at import time, then kept for the life of the
// process. null means the Upstash variables are not set.
let realLimiters: Record<LimitKind, Limiter[]> | null | undefined;

function getRealLimiters(): Record<LimitKind, Limiter[]> | null {
  if (realLimiters !== undefined) return realLimiters;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    realLimiters = null;
    return realLimiters;
  }
  const redis = new Redis({ url, token });
  const build = (kind: LimitKind) =>
    LIMITS_BY_KIND[kind].windows.map(
      ({ requests, seconds }) =>
        new Ratelimit({
          redis,
          // Sliding window: weights the previous window's count, so a burst at
          // a window boundary cannot get twice the limit through.
          limiter: Ratelimit.slidingWindow(requests, `${seconds} s`),
          // One prefix per kind and window so no two counters share a key.
          prefix: `rightsize:ratelimit:${kind}:${seconds}s`,
          // The library's own timeout lets the request through (success:
          // true), which would fail intake open. 0 turns it off; withTimeout
          // bounds the call instead.
          timeout: 0,
        }),
    );
  realLimiters = {
    intake: build("intake"),
    report: build("report"),
    lead: build("lead"),
  };
  return realLimiters;
}

export async function checkLimit(
  kind: LimitKind,
  ip: string,
): Promise<boolean> {
  return checkLimitWith(kind, ip, getRealLimiters()?.[kind] ?? null);
}

// On Vercel the platform sets x-forwarded-for and overwrites any value the
// client sent, so its first entry is the client. On another host this header
// must be set by a trusted proxy, or clients can pick their own key.
// Requests with no IP all share the key "unknown", which is the safe
// direction: they share one budget.
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
