import { expect, test } from "vitest";
import { engineData } from "@/data";
import { type EngineResult, runEngine } from "@/engine";
import type { WorkloadLine } from "@/schema/workload";
import { capturedPct, modelNamesFrom, verdict, waterfallBars } from "./view";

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

test("verdict: grade A, or a good grade with little at stake, is already efficient", () => {
  const sentence =
    "Already efficient: there is nothing meaningful left to fix yourself.";
  expect(verdict(graded("A", 96, true, 400))).toBe(sentence);
  expect(verdict(graded("B", 80, true, 12))).toBe(sentence);
});

test("verdict: a low grade with little at stake is not worth the time yet", () => {
  expect(verdict(graded("D", 42, true, 17.34))).toBe(
    "This setup is inefficient, but only $17.34/month is at stake, so it is not worth your time yet.",
  );
});

test("verdict: otherwise, the share of spend that can go", () => {
  expect(verdict(graded("F", 9, false, 1589.48))).toBe(
    "About 91% of this spend can go without lowering your quality bar.",
  );
  expect(verdict(graded("B", 80, false, 400))).toBe(
    "About 20% of this spend can go without lowering your quality bar.",
  );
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
