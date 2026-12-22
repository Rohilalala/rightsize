import { expect, test } from "vitest";
import { engineData } from "@/data";
import { inputOnly, type Tier } from "@/data/types";
import { type EngineResult, flagsFor, runEngine } from "@/engine";
import {
  type Allocation,
  CHANGE,
  type CostOptions,
  caches,
  costOf,
  TODAY,
} from "@/engine/cost";
import { fixtureData } from "@/engine/fixture";
import { letterFor } from "@/engine/grade";
import { candidates, tolerance } from "@/engine/select";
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
  // 3: the advice and pricing rules of design points 35 to 42. Reports stored
  // under an earlier version keep their own.
  expect(r.engineVersion).toBe("3");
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

test("a line that is not assessed is left out of the totals; with none assessed, nothing is efficient", () => {
  // 170,000 + 200 tokens a request: over mid's 160,000-token window.
  const unfit = { ...base, id: "u", modelId: "mid", inputTokens: 170_000 };
  const both = run({ ...inefficient, id: "b" }, unfit);
  expect(both.lines.map((l) => l.unassessed)).toEqual([undefined, true]);
  expect(both.totals.current).toBeCloseTo(1_600, 6);
  expect(both.totals.optimised).toBeCloseTo(176, 6);
  expect(both.flags).toEqual({ efficient: false, meterlineProminent: true });
  const none = run(unfit);
  expect(none.totals.current).toBe(0);
  expect(none.flags).toEqual({
    efficient: false,
    meterlineProminent: false,
    nothingAssessed: true,
  });
  // A reader that looks at the grade first sees nothing good claimed.
  expect(none.grade).toEqual({
    score: 0,
    letter: "F",
    gauges: { downgrade: 0, routing: 0, caching: 0, batch: 0 },
  });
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
// caching on today), 7,200 (over every minimum, caching and batch already on)
// and 3,000 in a 5,000-token request (Google's minimum met per request, not
// per prefix, batch on); then prompts past Haiku 5.5's price band (100,000
// input tokens), past GPT-6.x's (272,000), and past every model's window.
const SHAPES = [
  { inputTokens: 2_000, outputTokens: 300, cachedPrefixShare: 0.5 },
  {
    inputTokens: 800,
    outputTokens: 50,
    cachedPrefixShare: 0.6,
    usesCaching: true,
  },
  {
    inputTokens: 12_000,
    outputTokens: 500,
    cachedPrefixShare: 0.6,
    usesCaching: true,
    usesBatch: true,
  },
  {
    inputTokens: 5_000,
    outputTokens: 500,
    cachedPrefixShare: 0.6,
    usesBatch: true,
  },
  { inputTokens: 150_000, outputTokens: 1_000, cachedPrefixShare: 0.5 },
  { inputTokens: 300_000, outputTokens: 1_000, cachedPrefixShare: 0.5 },
  { inputTokens: 1_200_000, outputTokens: 1_000, cachedPrefixShare: 0.5 },
  // Fits GPT-6.1 Terra's and GPT-6 Luna's 1,050,000 window and no other.
  { inputTokens: 1_049_000, outputTokens: 1_000, cachedPrefixShare: 0.5 },
];
// A low volume, where a 300 s cache lifetime hits rarely, and two high ones.
const VOLUMES = [10_000, 1_000_000, 100_000_000];

// 92 models × 6 tasks × 3 qualities × 12 shapes: seconds, not milliseconds.
test(
  "real data: every model × task × quality runs cleanly",
  { timeout: 60_000 },
  () => {
    const { models } = engineData.snapshot;
    const model = (id: string) => {
      const m = models.find((x) => x.id === id);
      if (!m) throw new Error(id);
      return m;
    };
    const unrated = new Set(models.filter(inputOnly).map((m) => m.id));
    // One request fits the model's input cap and its window (an input-only
    // limit where the page gives one).
    const fits = (modelId: string, line: WorkloadLine) => {
      const m = model(modelId);
      const used = m.contextIsInputLimit
        ? line.inputTokens
        : line.inputTokens + line.outputTokens;
      return (
        line.inputTokens <= (m.maxInputTokens ?? Infinity) &&
        used <= (m.contextWindow ?? Infinity)
      );
    };
    // An alternative's cost with no caching on any model whose minimum the
    // line misses, read the cautious way (per prefix unless the provider says
    // per request): costOf sums its allocation entry by entry, and a prefix
    // share of 0 caches nothing.
    const capped = (line: WorkloadLine, alloc: Allocation[], o: CostOptions) =>
      alloc.reduce((sum, a) => {
        const c = model(a.modelId).caching;
        const measured =
          c.minPrefixOf === "request"
            ? line.inputTokens
            : line.inputTokens * line.cachedPrefixShare;
        const short = measured < (c.minPrefixTokens ?? 0);
        const l = short ? { ...line, cachedPrefixShare: 0 } : line;
        return sum + costOf(l, [a], o, engineData, CHANGE);
      }, 0);
    const rated = ["A", "B", "C"] as (Tier | undefined)[];
    const problems: string[] = [];
    let count = 0;
    for (const shape of SHAPES)
      for (const requestsPerMonth of VOLUMES)
        for (const m of models)
          for (const task of TASKS)
            for (const quality of QUALITIES) {
              const id = `${m.id}/${task}/${quality}/${shape.inputTokens}/${requestsPerMonth}`;
              const line = {
                ...base,
                ...shape,
                id,
                modelId: m.id,
                task,
                quality,
                requestsPerMonth,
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
              const l = r.lines[0];
              // A line whose requests do not fit today's model is left out, and
              // a result with nothing assessed never claims to be efficient.
              if (!fits(m.id, line)) {
                if (!l.unassessed)
                  problems.push(`${id}: should not be assessed`);
                if (r.totals.current !== 0 || l.options.length > 0)
                  problems.push(`${id}: an unassessed line is priced`);
                if (!r.flags.nothingAssessed || r.flags.efficient)
                  problems.push(
                    `${id}: nothing assessed, but flags say otherwise`,
                  );
                continue;
              }
              if (l.unassessed) problems.push(`${id}: fits, but not assessed`);
              if (numbers(r).some((n) => !Number.isFinite(n)))
                problems.push(`${id}: non-finite number`);
              if (r.totals.optimised > r.totals.current)
                problems.push(`${id}: optimised above current`);
              if (r.grade.score < 0 || r.grade.score > 100)
                problems.push(`${id}: score ${r.grade.score}`);
              const rec = l.recommendedModelId;
              if (rec !== m.id && unrated.has(rec))
                problems.push(`${id}: recommends unrated ${rec}`);
              const routed = l.routedModelId;
              if (quality === "cheapest" && routed !== null)
                problems.push(`${id}: cheapest routes to ${routed}`);
              const tier = engineData.tiers.find(
                (t) => t.modelId === routed && t.task === task,
              )?.tier;
              if (routed !== null && (routed === rec || !rated.includes(tier)))
                problems.push(`${id}: routes to ${routed} (tier ${tier})`);
              // No model the requests do not fit.
              if (!fits(rec, line))
                problems.push(
                  `${id}: recommends ${rec}, which it does not fit`,
                );
              if (routed !== null && !fits(routed, line))
                problems.push(
                  `${id}: routes to ${routed}, which it does not fit`,
                );
              for (const o of l.options)
                if (!fits(o.modelId, line))
                  problems.push(
                    `${id}: offers ${o.modelId}, which it does not fit`,
                  );
              // Today's bill takes the readings that make it lowest, so pricing
              // today's setup as an alternative never costs less.
              // A switch today's model does not offer is not on.
              const today = {
                batch: line.usesBatch && m.batchDiscount !== null,
                explicitCaching:
                  line.usesCaching && m.caching.kind === "explicit",
              };
              const asAlternative = costOf(
                line,
                [{ modelId: m.id, share: 1 }],
                today,
                engineData,
                CHANGE,
              );
              if (asAlternative < l.currentCost - tolerance(l.currentCost))
                problems.push(`${id}: today's stance raises today's bill`);
              // The plan: today's setup unchanged costs today's bill; any change
              // is an alternative, with no caching under a model's minimum. Its
              // switches are on the last math step.
              const last = l.math[l.math.length - 1].inputs;
              const plan = {
                batch: last.batch === "on",
                explicitCaching: last.explicitCaching === "on",
              };
              // A switch counts only on a model that offers it for this line.
              // A switch counts only on a model that offers it for this line.
              const onToday = (modelId: string) => {
                const x = model(modelId);
                const batchCounts =
                  x.batchDiscount !== null && line.batchableShare > 0;
                const cacheCounts =
                  x.caching.kind === "explicit" && line.cachedPrefixShare > 0;
                return !(
                  (batchCounts && plan.batch !== today.batch) ||
                  (cacheCounts &&
                    plan.explicitCaching !== today.explicitCaching)
                );
              };
              // Today's own model reads today's way; the recommended share from
              // its provider and host reads each point that way where today's
              // model leaves the same point open.
              const readingFor = (modelId: string, first: boolean) => {
                const x = model(modelId);
                if (!onToday(modelId)) return CHANGE;
                if (modelId === m.id) return TODAY;
                if (!first || x.provider !== m.provider || x.host !== m.host)
                  return CHANGE;
                // A dearer list price, at the band the line pays, shares nothing.
                const list = (p: typeof x) => {
                  const band =
                    p.longPrompt && line.inputTokens > p.longPrompt.above
                      ? p.longPrompt
                      : undefined;
                  return [
                    p.inputPerM * (band?.inputX ?? 1),
                    p.outputPerM * (band?.outputX ?? 1),
                  ];
                };
                const [mine, theirs] = [list(x), list(m)];
                if (mine[0] > theirs[0] + 1e-9 || mine[1] > theirs[1] + 1e-9)
                  return CHANGE;
                const c = m.caching;
                const stated = c.withBatch;
                return {
                  lifetime: c.ttlAssumed === true,
                  minimum:
                    c.minPrefixAssumed === true || c.minPrefixOf === "unclear",
                  batch:
                    x.caching.withBatch === "unstated"
                      ? stated === "unstated"
                      : stated !== undefined && stated !== "separate",
                  offPeak: m.offPeak !== undefined,
                };
              };
              const alloc = [
                { modelId: rec, share: 1 - l.routedShare },
                ...(routed === null
                  ? []
                  : [{ modelId: routed, share: l.routedShare }]),
              ];
              // Each share at its reading. A cautious one must also cache
              // nothing under a model's minimum.
              const expected = alloc.reduce((sum, a, i) => {
                const reading = readingFor(a.modelId, i === 0);
                return (
                  sum +
                  (reading === CHANGE
                    ? capped(line, [a], plan)
                    : costOf(line, [a], plan, engineData, reading))
                );
              }, 0);
              if (
                Math.abs(l.optimisedCost - expected) >
                tolerance(l.optimisedCost)
              )
                problems.push(`${id}: the plan is not priced as expected`);
              // The share kept on today's model costs at least today's price a
              // request, and exactly that when its hit rate does not depend on
              // the volume (no caching today, or every request a hit).
              if (routed !== null && rec === m.id && onToday(rec)) {
                const kept = costOf(line, [alloc[0]], plan, engineData, TODAY);
                const pro = alloc[0].share * l.currentCost;
                const free =
                  m.caching.ttlAssumed ||
                  !caches(m, line, today.explicitCaching, TODAY);
                if (kept < pro - tolerance(pro))
                  problems.push(`${id}: kept share below today's price`);
                if (free && Math.abs(kept - pro) > tolerance(pro))
                  problems.push(`${id}: kept share not at today's price`);
              }
              // A reason that rules every model out by length has no note
              // claiming the model was kept because nothing costs less.
              if (
                l.reason.includes("ruled out") &&
                l.notes.some((n) => /kept because/.test(n))
              )
                problems.push(`${id}: reason and note disagree`);
              const { downgrade, routing, caching, batch } = l.savings;
              const gap = downgrade + routing + caching + batch;
              if (
                Math.abs(gap - (l.currentCost - l.optimisedCost)) >
                tolerance(l.currentCost)
              )
                problems.push(`${id}: savings do not sum to the total`);
            }
    expect(count).toBe(
      SHAPES.length *
        VOLUMES.length *
        models.length *
        TASKS.length *
        QUALITIES.length,
    );
    expect(problems).toEqual([]);
  },
);

// The properties every plan must have, over random valid workloads: any model,
// task and requirement, any volume and length, every switch. Seeded, so a
// failure names a line that can be run again.
const RANDOM =
  "real data: 5,000 random workloads never cost more, and never drop below the requirement unsaid";
test(RANDOM, { timeout: 60_000 }, () => {
  let seed = 1;
  const random = () => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)];
  // Spread over the orders of magnitude, not bunched at the top.
  const upTo = (max: number) => Math.floor(max ** random());
  const share = () => pick([0, 1, random()]);
  const { models } = engineData.snapshot;
  const problems: string[] = [];
  for (let i = 0; i < 5_000; i++) {
    const line: WorkloadLine = {
      id: `r${i}`,
      label: "",
      modelId: pick(models).id,
      task: pick(TASKS),
      quality: pick(QUALITIES),
      requestsPerMonth: upTo(1_000_000_000),
      inputTokens: upTo(1_100_000),
      outputTokens: upTo(200_000),
      cachedPrefixShare: share(),
      batchableShare: share(),
      usesCaching: random() < 0.5,
      usesBatch: random() < 0.5,
    };
    const r = runEngine({ lines: [line] }, engineData);
    const [l] = r.lines;
    const at = `${i}: ${JSON.stringify(line)}`;
    if (numbers(r).some((n) => !Number.isFinite(n)))
      problems.push(`${at}: non-finite number`);
    if (l.optimisedCost > l.currentCost + tolerance(l.currentCost))
      problems.push(`${at}: costs more than today`);
    const levers = Object.values(l.savings);
    if (levers.some((v) => v < 0)) problems.push(`${at}: a negative lever`);
    const gap = levers.reduce((a, b) => a + b, 0);
    if (
      Math.abs(gap - (l.currentCost - l.optimisedCost)) >
      tolerance(l.currentCost)
    )
      problems.push(`${at}: levers do not sum to the saving`);
    const moved = l.recommendedModelId !== line.modelId;
    if (
      moved &&
      !l.newerVersion &&
      !candidates(line, engineData).includes(l.recommendedModelId)
    )
      problems.push(`${at}: ${l.recommendedModelId} misses the requirement`);
  }
  expect(problems).toEqual([]);
});
