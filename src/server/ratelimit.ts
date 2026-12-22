/**
 * Per-IP rate limits (Upstash Redis, fixed window). The library remembers a
 * refusal in the process until the window ends; a sliding window frees quota
 * earlier, so a used-up day kept the AI helper off for most of the next one.
 *
 * - intake (AI endpoint, every call costs money): 5 per minute AND 20 per day.
 *   Fails CLOSED: if Upstash is unconfigured, misconfigured, errors, or takes
 *   over 1,500 ms, the request is blocked (the manual form still works).
 * - intake in total (intake_all, every visitor together): 116 per day,
 *   checked after the visitor's own intake windows. Fails CLOSED.
 * - report creation: 20 per hour. Fails OPEN (allowed) on the same problems.
 * - lead form: 5 per hour. Fails OPEN.
 * - report emails: 5 per day per client IP (charged for every submission
 *   that reaches the email step, whatever is stored), then 3 per day per
 *   recipient and 90 per day in total. All fail CLOSED: an email that
 *   cannot be counted is not sent (the lead is still saved). The recipient's
 *   key is a SHA-256 digest, never the address.
 *   Known limit (no CAPTCHA, by decision): a visitor with many IPs can still
 *   use up the daily total; then report emails stop for the day, while leads
 *   still save.
 *
 * Windows are checked one after another, shortest first, and checking stops
 * at the first refusal: a request refused per minute does not use up the
 * daily budget. A request is allowed only if every window allows it.
 */
import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// The kinds checkLimit takes, keyed by the client's IP (email_ip: the
// client's daily report emails). checkEmailTo takes the other two together;
// checkIntakeAll takes intake_all.
export type IpLimitKind = "intake" | "report" | "lead" | "email_ip";
export type EmailLimitKind = "email_to" | "email_all";
export type LimitKind = IpLimitKind | EmailLimitKind | "intake_all";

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
  // One client cannot use up the daily total below on its own.
  email_ip: { windows: [{ requests: 5, seconds: 86_400 }], failClosed: true },
  email_to: { windows: [{ requests: 3, seconds: 86_400 }], failClosed: true },
  // Everything this service sends in a day. Below a typical free
  // transactional-email allowance, so abuse cannot run up the plan or burn
  // the sending domain's reputation.
  email_all: { windows: [{ requests: 90, seconds: 86_400 }], failClosed: true },
  // Every AI helper call in a day, all visitors together, so a visitor with
  // many IPs cannot spend more than this. The arithmetic, from the code's own
  // limits: a call sends at most MAX_INPUT_TOKENS (25,000) input tokens (the
  // system prompt, the output schema and a 2,000-character description come
  // to under 25,000 UTF-8 bytes, which intake/call.test.ts checks, and we
  // assume no tokenizer makes more tokens than bytes, as byte-level ones
  // cannot; the fixed request framing fits in the margin, see
  // MAX_INPUT_TOKENS) and gets at most MAX_OUTPUT_TOKENS (1,500). For gpt-6-luna, the INTAKE_MODEL in
  // .env.example, the 2026-12-22 price snapshot gives $0.10 input, $0.125
  // cache write (the dearer, so the worst case) and $0.50 output per million
  // tokens: 25,000 × $0.125/M + 1,500 × $0.50/M = $0.003875 a call, and
  // 116 × $0.003875 = $0.4495 a day, the most calls that stay within $0.45, so
  // the $4.98 prepaid OpenAI balance lasts at least ten days of sustained
  // abuse. The window is a UTC day (Upstash's windows start at the epoch);
  // a rolling 24 hours can see up to twice this across midnight ($0.90).
  // ratelimit.test.ts redoes the sum from the snapshot and fails above $0.45
  // or when the per-call figure moves: after a price or model change, redo
  // this sum and lower 116 if needed. At run time intakeConfig() in
  // intake/call.ts switches the intake off for any INTAKE_MODEL that is
  // unpriced or would pass $0.45 at this many calls.
  intake_all: {
    windows: [{ requests: 116, seconds: 86_400 }],
    failClosed: true,
  },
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

// `subject` is what the kind counts: the client's IP for the IP kinds, a
// digest or a fixed string for the email kinds. It is never logged.
export async function checkLimitWith(
  kind: LimitKind,
  subject: string,
  limiters: Limiter[] | null,
): Promise<boolean> {
  const { failClosed } = LIMITS_BY_KIND[kind];
  // Nothing to check (unconfigured, or an empty list): a fail-closed kind refuses.
  if (!limiters?.length) return !failClosed;
  const key = `${kind}:${subject}`;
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
      "Rate limiting is not configured: AI intake and report emails are blocked; report and lead limits are off.",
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
            // Fixed, so the library's remembered refusal ends when the
            // allowance returns. A burst across a boundary can get twice the
            // limit through.
            limiter: Ratelimit.fixedWindow(requests, window),
            prefix,
            timeout,
          }),
      );
    return {
      intake: build("intake"),
      report: build("report"),
      lead: build("lead"),
      email_ip: build("email_ip"),
      email_to: build("email_to"),
      email_all: build("email_all"),
      intake_all: build("intake_all"),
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
  kind: IpLimitKind,
  ip: string,
): Promise<boolean> {
  if (realLimiters === undefined) realLimiters = buildRealLimiters();
  return checkLimitWith(kind, ip, realLimiters?.[kind] ?? null);
}

// The mailbox an address reaches, for the limiter key only (the lead keeps
// the address as typed, lower-cased): sub-addressing goes (everything from the
// first "+" in the local part), and for Gmail dots in the local part go too
// and googlemail.com is gmail.com. Otherwise each variant would get its own
// per-recipient allowance.
function mailbox(to: string): string {
  const email = to.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  let local = email.slice(0, at).split("+")[0] ?? "";
  let domain = email.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replaceAll(".", "");
  return `${local}@${domain}`;
}

// SHA-256 hex of that mailbox, so neither the limiter's key space nor a log
// ever holds an address. node:crypto: this app runs only on the Node.js
// runtime (Cache Components does not allow a `runtime` export;
// node_modules/next/dist/docs/app/api-reference/file-conventions/route-segment-config/runtime.md).
export function recipientKey(to: string): string {
  return createHash("sha256").update(mailbox(to)).digest("hex");
}

// May a report email go to `to`? The recipient's limit, then the daily
// total, one after the other, so a refused recipient spends none of the
// total. Both fail closed. The client's own limit (checkLimit "email_ip") is
// charged before this, by leads.ts, whatever is stored.
export async function checkEmailToWith(
  to: string,
  limiters: { [K in EmailLimitKind]?: Limiter[] | null } | null,
): Promise<boolean> {
  return (
    (await checkLimitWith(
      "email_to",
      recipientKey(to),
      limiters?.email_to ?? null,
    )) && checkLimitWith("email_all", "all", limiters?.email_all ?? null)
  );
}

export async function checkEmailTo(to: string): Promise<boolean> {
  if (realLimiters === undefined) realLimiters = buildRealLimiters();
  return checkEmailToWith(to, realLimiters);
}

// May the AI helper make one more call today, counting every visitor
// together? Checked after the visitor's own intake limit. Fails closed.
export async function checkIntakeAll(): Promise<boolean> {
  if (realLimiters === undefined) realLimiters = buildRealLimiters();
  return checkLimitWith("intake_all", "all", realLimiters?.intake_all ?? null);
}

// On Vercel the platform sets x-forwarded-for and overwrites any value the
// client sent, so its first entry is the client. On another host this header
// must be set by a trusted proxy, or clients can pick their own key.
// Requests with no IP all share the key "unknown", which is the safe
// direction: they share one budget. The result is a limiter key (ipKey), not
// always the exact address.
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ipKey(forwarded || headers.get("x-real-ip")?.trim() || "unknown");
}

// IPv4 as it is. IPv6 by its /64 (first four groups, after expanding `::`):
// one customer is usually given a whole /64 and could rotate through it to
// get a fresh allowance per address. An IPv4-mapped address (::ffff:a.b.c.d)
// is that IPv4 address. Anything node:net does not call IPv6 is unchanged.
function ipKey(ip: string): string {
  if (isIP(ip) !== 6) return ip;
  const groups = (part: string | undefined) =>
    (part ? part.split(":") : []).flatMap((g) => {
      if (!g.includes(".")) return [Number.parseInt(g, 16)];
      const [a = 0, b = 0, c = 0, d = 0] = g.split(".").map(Number);
      return [a * 256 + b, c * 256 + d]; // an embedded IPv4 is two groups
    });
  const [head, tail] = ip.replace(/%.*$/, "").split("::");
  const front = groups(head);
  const back = groups(tail);
  const all = [
    ...front,
    ...Array<number>(8 - front.length - back.length).fill(0),
    ...back,
  ];
  if (all.slice(0, 5).every((g) => g === 0) && all[5] === 0xffff) {
    const [hi = 0, lo = 0] = all.slice(6);
    return [hi >> 8, hi & 255, lo >> 8, lo & 255].join(".");
  }
  return `${all
    .slice(0, 4)
    .map((g) => g.toString(16))
    .join(":")}::/64`;
}
