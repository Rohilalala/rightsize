import { expect, test } from "vitest";
import { engineData } from "@/data";
import { type EngineResult, flagsFor, runEngine } from "@/engine";
import type { WorkloadLine } from "@/schema/workload";
import {
  capturedPct,
  meterlineCase,
  modelNamesFrom,
  standing,
  verdict,
  waterfallBars,
} from "./view";

const line = (o: Partial<WorkloadLine>): WorkloadLine => ({
  id: "a",
  label: "",
  modelId: "gpt-4o",
  requestsPerMonth: 200_000,
  inputTokens: 800,
  outputTokens: 50,
  task: "classification",
  quality: "cheapest",
  cachedPrefixShare: 0.6,
  batchableShare: 1,
  usesCaching: false,
  usesBatch: false,
  ...o,
});
const mixed = runEngine(
  {
    lines: [
      line({}),
      line({
        id: "b",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 40_000,
        inputTokens: 6_000,
        outputTokens: 500,
        task: "chat",
        quality: "good_enough",
        cachedPrefixShare: 0.7,
        batchableShare: 0,
      }),
    ],
  },
  engineData,
);
// The mixed result with its grade, flags, and savings replaced.
const graded = (
  letter: EngineResult["grade"]["letter"],
  score: number,
  efficient: boolean,
  monthlySavings: number,
): EngineResult => ({
  ...mixed,
  grade: { ...mixed.grade, letter, score },
  flags: { efficient, meterlineProminent: false },
  totals: { ...mixed.totals, monthlySavings },
});

test("standing: efficient is A or small stakes; otherwise savings", () => {
  expect(standing(graded("A", 96, true, 400))).toBe("efficient");
  expect(standing(graded("B", 80, true, 30))).toBe("small-stakes");
  expect(standing(graded("F", 9, true, 12))).toBe("small-stakes");
  expect(standing(graded("B", 80, false, 400))).toBe("savings");
});

test("verdict: one sentence per standing", () => {
  expect(verdict(graded("A", 96, true, 400))).toBe(
    "Already efficient: there is nothing meaningful left to fix yourself.",
  );
  expect(verdict(graded("B", 80, true, 30))).toBe(
    "This setup could cost about 20% less, but only $30.00/month is at stake, so it is not worth your time yet.",
  );
  expect(verdict(graded("F", 9, false, 1589.48))).toBe(
    "About 91% of this spend can go without lowering your quality bar.",
  );
});

test("meterlineCase: why Meterline is prominent, from the engine's flags", () => {
  const withTotals = (monthlySavings: number, meterlineSaving: number) => {
    const totals = { ...mixed.totals, monthlySavings, meterlineSaving };
    return { ...mixed, totals, flags: flagsFor(totals, "C") };
  };
  expect(meterlineCase(withTotals(1000.01, 30))).toBe("savings");
  expect(meterlineCase(withTotals(4000, 1236))).toBe("savings");
  expect(meterlineCase(withTotals(1000, 1236))).toBe("capacity");
  expect(meterlineCase(withTotals(0, 1000.01))).toBe("capacity");
  expect(meterlineCase(withTotals(1000, 1000))).toBe("quiet");
  expect(meterlineCase(withTotals(12, 2.47))).toBe("quiet");
});

test("waterfallBars: six bars, each lever starting where the last one ended", () => {
  const { totals } = mixed;
  const bars = waterfallBars(totals);
  expect(bars.map((b) => [b.key, b.label])).toEqual([
    ["current", "Current"],
    ["downgrade", "Model switch"],
    ["routing", "Routing"],
    ["caching", "Caching"],
    ["batch", "Batch"],
    ["optimised", "Optimised"],
  ]);
  expect(bars[0]).toEqual({
    key: "current",
    label: "Current",
    from: 0,
    to: totals.current,
    value: totals.current,
  });
  for (let i = 1; i <= 4; i++) {
    expect(bars[i].from).toBe(bars[i - 1].to);
    expect(bars[i].from - bars[i].to).toBeCloseTo(bars[i].value, 9);
  }
  expect(bars[1].value).toBe(totals.savings.downgrade);
  expect(bars[3].value).toBe(0); // this workload leaves nothing to caching
  expect(bars[4].to).toBeCloseTo(totals.optimised, 6);
  expect(bars[5]).toEqual({
    key: "optimised",
    label: "Optimised",
    from: 0,
    to: totals.optimised,
    value: totals.optimised,
  });
});

test("capturedPct: a gauge as a percent, never 100% before nothing is left", () => {
  expect(capturedPct(1)).toBeNull();
  expect(capturedPct(0.55)).toBe("55%");
  expect(capturedPct(0.998)).toBe("99%");
  expect(capturedPct(0)).toBe("0%");
});

test("modelNamesFrom maps every model ID to its display name", () => {
  const names = modelNamesFrom(engineData.snapshot);
  expect(Object.keys(names)).toHaveLength(engineData.snapshot.models.length);
  expect(names["gpt-4o"]).toBe("GPT-4o");
  expect(names["claude-opus-5-5"]).toBe("Claude Opus 5.5");
});
