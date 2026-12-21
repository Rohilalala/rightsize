import { expect, test } from "vitest";
import { formatInput, formatPct, formatUsd } from "./format";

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
  expect(formatUsd(-0.004)).toBe("$0");
  expect(formatUsd(0.004)).toBe("$0");
});

test("formatPct rounds a share to a whole percent", () => {
  expect(formatPct(0.4)).toBe("40%");
  expect(formatPct(1)).toBe("100%");
  expect(formatPct(0.554)).toBe("55%");
  expect(formatPct(-0)).toBe("0%");
});

test("formatInput shows money keys to the cent and other numbers to 4 places", () => {
  expect(formatInput("cost", 380.00000001061863)).toBe("$380.00");
  expect(formatInput("costIfApplied", 12.36)).toBe("$12.36");
  expect(formatInput("meterlineSaving", 1236)).toBe("$1,236.00");
  expect(formatInput("finalCostWithRouting", 140.024656)).toBe("$140.02");
  expect(formatInput("requestsPerMonth", 200000)).toBe("200,000");
  expect(formatInput("gpt-4o.cacheHitRate", 0.95123456)).toBe("0.9512");
  expect(formatInput("gpt-4o.inputPerM", 2.5)).toBe("2.5");
  expect(formatInput("batch", "on")).toBe("on");
});
