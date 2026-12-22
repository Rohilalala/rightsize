import { expect, test } from "vitest";
import { formatInput, formatPct, formatUsd, isZeroUsd, plural } from "./format";

test("formatUsd shows cents under $100 and whole dollars from $100", () => {
  expect(formatUsd(1234.5)).toBe("$1,235");
  expect(formatUsd(12.345)).toBe("$12.35");
  expect(formatUsd(0)).toBe("$0");
  expect(formatUsd(1e9)).toBe("$1,000,000,000");
  expect(formatUsd(12)).toBe("$12.00");
  expect(formatUsd(99.99)).toBe("$99.99");
  expect(formatUsd(100)).toBe("$100");
  expect(formatUsd(99.996)).toBe("$100");
});

test("formatUsd never shows -$0", () => {
  expect(formatUsd(-0)).toBe("$0");
  expect(formatUsd(-1e-9)).toBe("$0");
});

test("formatUsd: a real amount under a cent is <$0.01, never $0", () => {
  expect(formatUsd(1e-7)).toBe("$0"); // floating-point dust, not an amount
  expect(formatUsd(0.000_002_8)).toBe("<$0.01");
  expect(formatUsd(0.001)).toBe("<$0.01");
  expect(formatUsd(0.004_999)).toBe("<$0.01");
  expect(formatUsd(0.005)).toBe("$0.01");
});

test("formatPct rounds a share to a whole percent", () => {
  expect(formatPct(0.4)).toBe("40%");
  expect(formatPct(1)).toBe("100%");
  expect(formatPct(0.554)).toBe("55%");
  expect(formatPct(-0)).toBe("0%");
});

test("formatInput: each math-trail value in its unit", () => {
  expect(formatInput("cost", 380.00000001061863)).toBe("$380.00");
  expect(formatInput("costIfApplied", 12.36)).toBe("$12.36");
  expect(formatInput("meterlineSaving", 1236)).toBe("$1,236.00");
  expect(formatInput("finalCostWithRouting", 140.024656)).toBe("$140.02");
  expect(formatInput("cost", 0.000_002_8)).toBe("$0.0000028");
  expect(formatInput("gpt-4o.inputPerM", 2.5)).toBe("$2.50");
  expect(formatInput("gpt-6-luna.cacheWritePerM", 0.125)).toBe("$0.125");
  expect(formatInput("cachedPrefixShare", 0.6)).toBe("60%");
  expect(formatInput("gpt-4o.share", 0.75)).toBe("75%");
  expect(formatInput("gpt-4o.cacheHitRate", 0.95123456)).toBe("95.12%");
  expect(formatInput("gpt-4o.batchDiscount", 0.5)).toBe("50%");
  expect(formatInput("meterlineDiscount", 0.2)).toBe("20%");
  expect(formatInput("requestsPerMonth", 200000)).toBe("200,000");
  expect(formatInput("gpt-4o.cacheTtlSeconds", 300)).toBe("300");
  expect(formatInput("batch", "on")).toBe("on");
  expect(formatInput("gpt-4o.batchDiscount", "none")).toBe("none");
});

test("isZeroUsd: anything that shows as $0", () => {
  expect(isZeroUsd(0)).toBe(true);
  expect(isZeroUsd(-1e-9)).toBe(true);
  expect(isZeroUsd(1e-7)).toBe(true);
  expect(isZeroUsd(0.004)).toBe(false);
  expect(isZeroUsd(0.005)).toBe(false);
});

test("plural: 0, 1, and many", () => {
  expect(plural(0, "request")).toBe("0 requests");
  expect(plural(1, "request")).toBe("1 request");
  expect(plural(1_200_000, "request")).toBe("1,200,000 requests");
  expect(plural(1, "token")).toBe("1 token");
  expect(plural(900, "token")).toBe("900 tokens");
  expect(plural(0, "line")).toBe("0 lines");
  expect(plural(1, "line")).toBe("1 line");
  expect(plural(10, "line")).toBe("10 lines");
});

// The share card and its words use formatUsd too: its boundaries.
test.each([
  [-0, "$0"],
  [1e-9, "$0"], // floating-point dust, not an amount
  [0.0049, "<$0.01"],
  [0.005, "$0.01"],
  [99.99, "$99.99"],
  [99.995, "$100"],
  [1_234_567_890, "$1,234,567,890"],
])("formatUsd(%s) is %s", (n, s) => expect(formatUsd(n)).toBe(s));
