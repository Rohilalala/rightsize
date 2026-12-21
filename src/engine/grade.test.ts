import { expect, test } from "vitest";
import { engineData } from "@/data";
import type { Tier } from "@/data/types";
import { type EngineResult, flagsFor, runEngine } from "@/engine";
import { type Allocation, type CostOptions, costOf } from "@/engine/cost";
import { fixtureData } from "@/engine/fixture";
import { letterFor } from "@/engine/grade";
import { tolerance } from "@/engine/select";
import { QUALITIES, TASKS, type WorkloadLine } from "@/schema/workload";

const base = {
  id: "l",
  label: "",
  modelId: "big",
  requestsPerMonth: 100_000,
  inputTokens: 1_000,
  outputTokens: 200,
  task: "classification",
  quality: "frontier",
  cachedPrefixShare: 0,
  batchableShare: 0,
  usesCaching: false,
  usesBatch: false,
} as const;
const efficient = { ...base, modelId: "small", quality: "cheapest" } as const;
const inefficient = { ...base, quality: "good_enough" } as const;
const run = (...lines: WorkloadLine[]) => runEngine({ lines }, fixtureData);

// Every number anywhere in a value: objects, arrays, nested.
const numbers = (x: unknown): number[] =>
  typeof x === "number"
    ? [x]
    : x !== null && typeof x === "object"
      ? Object.values(x).flatMap(numbers)
      : [];

test("letter bands: A ≥ 90, B ≥ 75, C ≥ 55, D ≥ 35, F below", () => {
  const scores = [100, 90, 89, 75, 74, 55, 54, 35, 34, 0];
  expect(scores.map(letterFor)).toEqual([
    "A",
    "A",
    "B",
    "B",
    "C",
    "C",
    "D",
    "D",
    "F",
    "F",
  ]);
});

test("efficient setup: no savings, A, honest message, no Meterline push", () => {
  const r = run(efficient);
  expect(r.totals.monthlySavings).toBe(0);
  expect(r.grade.score).toBe(100);
  expect(r.grade.letter).toBe("A");
  expect(r.flags).toEqual({ efficient: true, meterlineProminent: false });
  expect(r.grade.gauges).toEqual({
    downgrade: 1,
    routing: 1,
    caching: 1,
    batch: 1,
  });
});

test("large efficient setup gets both flags", () => {
  const r = run({ ...efficient, requestsPerMonth: 20_000_000 });
  expect(r.totals.current).toBeCloseTo(6_400, 6);
  expect(r.totals.optimised).toBeCloseTo(6_400, 6);
  expect(r.totals.meterlineSaving).toBeCloseTo(1_280, 6);
  expect(r.flags).toEqual({ efficient: true, meterlineProminent: true });
});

test("zero volume: score 100, A, every number finite", () => {
  const r = run({ ...base, requestsPerMonth: 0 });
  expect(r.grade.score).toBe(100);
  expect(r.grade.letter).toBe("A");
  expect(r.grade.gauges).toEqual({
    downgrade: 1,
    routing: 1,
    caching: 1,
    batch: 1,
  });
  expect(numbers(r).filter((n) => !Number.isFinite(n))).toEqual([]);
});

test("inefficient setup: totals, F, gauges per lever", () => {
  const r = run(inefficient);
  expect(r.snapshotId).toBe("fixture");
  expect(r.engineVersion).toBe("1");
  expect(r.totals.current).toBeCloseTo(1_600, 6);
  expect(r.totals.optimised).toBeCloseTo(176, 6);
  expect(r.totals.monthlySavings).toBeCloseTo(1_424, 6);
  expect(r.totals.annualSavings).toBeCloseTo(17_088, 6);
  expect(r.totals.meterlineSaving).toBeCloseTo(35.2, 6);
  expect(r.totals.savings.downgrade).toBeCloseTo(1_280, 6);
  expect(r.totals.savings.routing).toBeCloseTo(144, 6);
  expect(r.grade.score).toBe(11);
  expect(r.grade.letter).toBe("F");
  expect(r.flags).toEqual({ efficient: false, meterlineProminent: true });
  expect(r.grade.gauges.downgrade).toBeCloseTo(0.2, 6); // 1 − 1280/1600
  expect(r.grade.gauges.routing).toBeCloseTo(0.55, 6); // 1 − 144/320
  expect(r.grade.gauges.caching).toBe(1);
  expect(r.grade.gauges.batch).toBe(1);
  const order = ["downgrade", "routing", "caching", "batch"];
  expect(Object.keys(r.totals.savings)).toEqual(order);
  expect(Object.keys(r.grade.gauges)).toEqual(order);
});

test("two lines: totals are the sums of the lines", () => {
  const r = run({ ...efficient, id: "a" }, { ...inefficient, id: "b" });
  const [a, b] = r.lines;
  expect(r.totals.current).toBeCloseTo(a.currentCost + b.currentCost, 6);
  expect(r.totals.current).toBeCloseTo(1_632, 6);
  expect(r.totals.optimised).toBeCloseTo(a.optimisedCost + b.optimisedCost, 6);
  for (const lever of ["downgrade", "routing", "caching", "batch"] as const)
    expect(r.totals.savings[lever]).toBeCloseTo(
      a.savings[lever] + b.savings[lever],
      6,
    );
  expect(r.totals.annualSavings).toBeCloseTo(12 * r.totals.monthlySavings, 6);
  const { downgrade, routing, caching, batch } = r.totals.savings;
  expect(downgrade + routing + caching + batch).toBeCloseTo(
    r.totals.monthlySavings,
    6,
  );
});

test("small savings: inefficient but not worth your time yet", () => {
  // 3,000 requests: 1,424 × 0.03 = $42.72 saved, under the $50 line.
  const r = run({ ...inefficient, requestsPerMonth: 3_000 });
  expect(r.totals.monthlySavings).toBeCloseTo(42.72, 6);
  expect(r.grade.letter).toBe("F");
  expect(r.flags.efficient).toBe(true);
});

test("grade A is efficient even with $50 or more to save", () => {
  // Batch a tenth at half price: 1,600 − 0.1 × 0.5 × 1,600 = 1,520, score 95.
  const r = run({ ...base, batchableShare: 0.1 });
  expect(r.totals.monthlySavings).toBeCloseTo(80, 6);
  expect(r.grade.score).toBe(95);
  expect(r.flags).toEqual({ efficient: true, meterlineProminent: false });
});

test("score rounds to the nearest whole number", () => {
  // Batching a share b of big's traffic at half price: score = 100 × (1 − b/2).
  // b 0.088: 1,529.6 / 1,600 = 95.6 → 96 (floor and trunc give 95).
  expect(run({ ...base, batchableShare: 0.088 }).grade.score).toBe(96);
  // b 0.096: 1,523.2 / 1,600 = 95.2 → 95 (ceil gives 96).
  expect(run({ ...base, batchableShare: 0.096 }).grade.score).toBe(95);
});

test("thresholds: exactly $50 is not efficient, exactly $1,000 is not prominent", () => {
  const flags = (
    monthlySavings: number,
    meterlineSaving: number,
    letter: "A" | "B",
  ) => flagsFor({ monthlySavings, meterlineSaving }, letter);
  expect(flags(50, 0, "B").efficient).toBe(false);
  expect(flags(50, 0, "A").efficient).toBe(true);
  expect(flags(1_000, 0, "B").meterlineProminent).toBe(false);
  expect(flags(0, 1_000, "B").meterlineProminent).toBe(false);
});

// Line shapes for the sweep. Repeated prefixes of 1,000 tokens (under OpenAI's
// and Google's cache minimums), 480 (under all but Mistral's 64, with explicit
// caching on today) and 7,200 (over every minimum); then prompts past Haiku
// 5.5's price band (100,000 input tokens) and past GPT-6.x's (272,000).
const SHAPES = [
  { inputTokens: 2_000, outputTokens: 300, cachedPrefixShare: 0.5 },
  {
    inputTokens: 800,
    outputTokens: 50,
    cachedPrefixShare: 0.6,
    usesCaching: true,
  },
  { inputTokens: 12_000, outputTokens: 500, cachedPrefixShare: 0.6 },
  { inputTokens: 150_000, outputTokens: 1_000, cachedPrefixShare: 0.5 },
  { inputTokens: 300_000, outputTokens: 1_000, cachedPrefixShare: 0.5 },
];

test("real data: every model × task × quality runs cleanly", () => {
  const { models } = engineData.snapshot;
  const legacy = new Set(
    models.filter((m) => m.role === "legacy").map((m) => m.id),
  );
  const pastBand = (modelId: string, line: WorkloadLine) =>
    line.inputTokens >
    (models.find((x) => x.id === modelId)?.longPromptAbove ?? Infinity);
  const pastWindow = (modelId: string, line: WorkloadLine) =>
    line.inputTokens + line.outputTokens >
    (models.find((x) => x.id === modelId)?.contextWindow ?? Infinity);
  // A line's cost with no caching on any model whose minimum the prefix
  // misses: costOf sums its allocation entry by entry, and a prefix share of
  // 0 caches nothing.
  const capped = (line: WorkloadLine, alloc: Allocation[], o: CostOptions) =>
    alloc.reduce((sum, a) => {
      const min = models.find((x) => x.id === a.modelId)?.caching
        .minPrefixTokens;
      const short = line.inputTokens * line.cachedPrefixShare < (min ?? 0);
      const l = short ? { ...line, cachedPrefixShare: 0 } : line;
      return sum + costOf(l, [a], o, engineData);
    }, 0);
  const rated = ["A", "B", "C"] as (Tier | undefined)[];
  const problems: string[] = [];
  let count = 0;
  for (const shape of SHAPES)
    for (const m of models)
      for (const task of TASKS)
        for (const quality of QUALITIES) {
          const id = `${m.id}/${task}/${quality}/${shape.inputTokens}`;
          const line = {
            ...base,
            ...shape,
            id,
            modelId: m.id,
            task,
            quality,
            requestsPerMonth: 1_000_000,
            batchableShare: 0.3,
          };
          count++;
          let r: EngineResult;
          try {
            r = runEngine({ lines: [line] }, engineData);
          } catch (e) {
            problems.push(`${id}: throws ${(e as Error).message}`);
            continue;
          }
          if (numbers(r).some((n) => !Number.isFinite(n)))
            problems.push(`${id}: non-finite number`);
          if (r.totals.optimised > r.totals.current)
            problems.push(`${id}: optimised above current`);
          if (r.grade.score < 0 || r.grade.score > 100)
            problems.push(`${id}: score ${r.grade.score}`);
          const l = r.lines[0];
          const rec = l.recommendedModelId;
          if (rec !== m.id && legacy.has(rec))
            problems.push(`${id}: recommends legacy ${rec}`);
          const routed = l.routedModelId;
          if (quality === "cheapest" && routed !== null)
            problems.push(`${id}: cheapest routes to ${routed}`);
          const tier = engineData.tiers.find(
            (t) => t.modelId === routed && t.task === task,
          )?.tier;
          if (routed !== null && (routed === rec || !rated.includes(tier)))
            problems.push(`${id}: routes to ${routed} (tier ${tier})`);
          // A model past its price band is priced too low: only the current
          // model may stay there, and never as a routing target or an option.
          if (rec !== m.id && pastBand(rec, line))
            problems.push(`${id}: recommends ${rec} past its price band`);
          if (routed !== null && pastBand(routed, line))
            problems.push(`${id}: routes to ${routed} past its price band`);
          for (const o of l.options)
            if (pastBand(o.modelId, line))
              problems.push(`${id}: offers ${o.modelId} past its price band`);
          // Nor one whose context window the request does not fit.
          if (rec !== m.id && pastWindow(rec, line))
            problems.push(`${id}: recommends ${rec} past its context window`);
          if (routed !== null && pastWindow(routed, line))
            problems.push(`${id}: routes to ${routed} past its context window`);
          for (const o of l.options)
            if (pastWindow(o.modelId, line))
              problems.push(
                `${id}: offers ${o.modelId} past its context window`,
              );
          // No caching credit on a prefix under a model's minimum, today or
          // in the final plan (its switches are on the last math step).
          const today = {
            batch: line.usesBatch,
            explicitCaching: line.usesCaching,
          };
          if (
            Math.abs(
              l.currentCost -
                capped(line, [{ modelId: m.id, share: 1 }], today),
            ) > tolerance(l.currentCost)
          )
            problems.push(
              `${id}: today's cost caches a prefix under the minimum`,
            );
          const last = l.math[l.math.length - 1].inputs;
          const plan = {
            batch: last.batch === "on",
            explicitCaching: last.explicitCaching === "on",
          };
          const alloc = [
            { modelId: rec, share: 1 - l.routedShare },
            ...(routed === null
              ? []
              : [{ modelId: routed, share: l.routedShare }]),
          ];
          if (
            Math.abs(l.optimisedCost - capped(line, alloc, plan)) >
            tolerance(l.optimisedCost)
          )
            problems.push(`${id}: the plan caches a prefix under the minimum`);
          const { downgrade, routing, caching, batch } = l.savings;
          const gap = downgrade + routing + caching + batch;
          if (
            Math.abs(gap - (l.currentCost - l.optimisedCost)) >
            tolerance(l.currentCost)
          )
            problems.push(`${id}: savings do not sum to the total`);
        }
  expect(count).toBe(
    SHAPES.length * models.length * TASKS.length * QUALITIES.length,
  );
  expect(problems).toEqual([]);
});
