/**
 * Per-IP rate limits (Upstash Redis, sliding window).
 *
 * - intake (AI endpoint, every call costs money): 5 per minute AND 20 per day.
 *   Fails CLOSED: if Upstash is unconfigured, misconfigured, errors, or takes
 *   over 1,500 ms, the request is blocked (the manual form still works).
 * - report creation: 20 per hour. Fails OPEN (allowed) on the same problems.
 * - lead form: 5 per hour. Fails OPEN.
 *
 * Windows are checked one after another, shortest first, and checking stops
 * at the first refusal: a request refused per minute does not use up the
 * daily budget. A request is allowed only if every window allows it.
 */
import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type LimitKind = "intake" | "report" | "lead";

// Windows are listed shortest first; checkLimitWith checks them in this order.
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
const TIMED_OUT = Symbol("timed out");

// Calls one limiter, bounded by TIMEOUT_MS. A synchronous throw inside
// `limit` becomes a rejection, and the timer is always cleared.
function callLimiter(
  limiter: Limiter,
  key: string,
): Promise<{ success: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    new Promise<{ success: boolean }>((resolve) => resolve(limiter.limit(key))),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(TIMED_OUT), TIMEOUT_MS);
    }),
  ]).finally(() => clearTimeout(timer));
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
    for (const limiter of limiters) {
      const result = await callLimiter(limiter, key);
      if (result?.success !== true) return false;
    }
    return true;
  } catch (error) {
    // Never log the error's message, stack or cause: Upstash messages quote
    // whole Redis commands, which can hold other users' IPs when requests
    // share a pipeline. Only a name shaped like a class name is logged (the
    // constructor name is minified in production builds).
    const name = error instanceof Error ? error.name : undefined;
    const reason =
      error === TIMED_OUT
        ? "timeout"
        : typeof name === "string" && /^[A-Z][A-Za-z]*Error$/.test(name)
          ? name
          : "Error";
    console.error("Rate limit check failed", kind, reason);
    return !failClosed;
  }
}

// The options handed to the library for each window of a kind.
export function limiterOptions(kind: LimitKind) {
  return LIMITS_BY_KIND[kind].windows.map(({ requests, seconds }) => ({
    requests,
    window: `${seconds} s` as const,
    // One prefix per kind and window so no two counters share a key.
    prefix: `rightsize:ratelimit:${kind}:${seconds}s`,
    // The library allows the request when its own timeout fires (success:
    // true, reason "timeout"), which would fail intake open. Its source, not
    // its docs, shows that 0 turns it off (src/ratelimit.ts: only
    // `timeout > 0` arms it); callLimiter bounds each call instead.
    timeout: 0,
  }));
}

function buildRealLimiters(): Record<LimitKind, Limiter[]> | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    console.warn(
      "Rate limiting is not configured: AI intake is blocked; report and lead limits are off.",
    );
    return null;
  }
  try {
    const redis = new Redis({ url, token });
    const build = (kind: LimitKind) =>
      limiterOptions(kind).map(
        ({ requests, window, prefix, timeout }) =>
          new Ratelimit({
            redis,
            // Sliding window: weights the previous window's count, so a burst
            // at a window boundary cannot get twice the limit through.
            limiter: Ratelimit.slidingWindow(requests, window),
            prefix,
            timeout,
          }),
      );
    return {
      intake: build("intake"),
      report: build("report"),
      lead: build("lead"),
    };
  } catch {
    // The error text quotes the URL, password included if one was pasted.
    console.error(
      "Rate limiting is off: the Upstash client could not be created from UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.",
    );
    return null;
  }
}

// Built on first use, never at import time, then kept for the life of the
// process, including a null outcome, so a bad setup is not retried and
// re-logged on every request.
let realLimiters: Record<LimitKind, Limiter[]> | null | undefined;

export async function checkLimit(
  kind: LimitKind,
  ip: string,
): Promise<boolean> {
  if (realLimiters === undefined) realLimiters = buildRealLimiters();
  return checkLimitWith(kind, ip, realLimiters?.[kind] ?? null);
}

// On Vercel the platform sets x-forwarded-for and overwrites any value the
// client sent, so its first entry is the client. On another host this header
// must be set by a trusted proxy, or clients can pick their own key.
// Requests with no IP all share the key "unknown", which is the safe
// direction: they share one budget. IPv6 clients can rotate addresses within
// their own prefix, so the per-IP limit slows abuse and the daily budget on
// the LLM key is the hard cap.
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
