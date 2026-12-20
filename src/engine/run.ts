import type { EngineData, Tier } from "@/data/types";
import {
  type Allocation,
  type CostOptions,
  cacheHitRate,
  costOf,
} from "@/engine/cost";
import { mathStep, notesFor, reasonFor, tradeOff } from "@/engine/explain";
import {
  byCost,
  candidates,
  modelOf,
  routedModel,
  tierOf,
  tolerance,
} from "@/engine/select";
import type { WorkloadLine } from "@/schema/workload";

export { candidates } from "@/engine/select";

export type Lever = "downgrade" | "routing" | "batch" | "caching";
export interface MathStep {
  step: "baseline" | Lever | "meterline";
  formula: string;
  inputs: Record<string, number | string>;
  sourceUrls: string[];
  checkedOn: string;
}
export interface ModelOption {
  modelId: string;
  monthlyCost: number;
  tier: Tier;
  tradeOff: string;
}
export interface LineResult {
  lineId: string;
  currentModelId: string;
  recommendedModelId: string;
  routedModelId: string | null;
  routedShare: number;
  currentCost: number;
  optimisedCost: number;
  meterlineSaving: number;
  savings: Record<Lever, number>;
  costEntering: Record<Lever, number>;
  reason: string;
  notes: string[];
  options: ModelOption[];
  math: MathStep[];
}
export interface Totals {
  current: number;
  optimised: number;
  monthlySavings: number;
  annualSavings: number;
  meterlineSaving: number;
  savings: Record<Lever, number>;
}
// What a step prices: the model split and the batch and caching switches.
export interface Config {
  alloc: Allocation[];
  opts: CostOptions;
}

// A run keeps raw step deltas; runLine settles them for the chosen run only.
type Run = Omit<LineResult, "reason" | "notes" | "options" | "savings"> & {
  raw: Record<Lever, number>;
};

// Lever order. Caching comes before batch because batched requests give up
// caching, so batch must beat the cost that already includes caching.
const LEVERS: Lever[] = ["downgrade", "routing", "caching", "batch"];
const all = (modelId: string): Allocation[] => [{ modelId, share: 1 }];

// Raw step deltas → savings that are never negative yet still sum to the
// total: a costlier model switch is carried into the levers after it.
function settle(raw: Record<Lever, number>) {
  const savings = { downgrade: 0, routing: 0, caching: 0, batch: 0 };
  const paidOffBy: Lever[] = [];
  let carry = 0;
  for (const lever of LEVERS) {
    const v = raw[lever] + carry;
    if (carry < 0 && raw[lever] > 0) paidOffBy.push(lever);
    savings[lever] = Math.max(v, 0);
    carry = Math.min(v, 0);
  }
  return { savings, carry, paidOffBy };
}

// Hit rate each model's cache sees under `c`, for the math trail. Mirrors
// costOf: only the requests that are not batched use the cache.
function hitRates(line: WorkloadLine, c: Config, data: EngineData) {
  const rates: Record<string, number> = {};
  for (const { modelId, share } of c.alloc) {
    const m = modelOf(modelId, data);
    const b =
      c.opts.batch && m.batchDiscount !== null ? line.batchableShare : 0;
    const realtime = line.requestsPerMonth * share * (1 - b);
    rates[modelId] = cacheHitRate(realtime, m.caching.ttlSeconds ?? 0);
  }
  return rates;
}

// The four levers in order with `modelId` as the recommendation. The model
// switch is always made; every other lever is kept only if it lowers the cost.
// ponytail: each lever is kept greedily at the flags left by the steps before
// it, not chosen by searching every combination of levers.
function runFor(
  line: WorkloadLine,
  modelId: string,
  routedId: string | null,
  data: EngineData,
): Run {
  const share = data.routingEasyShare[line.task];
  const routed =
    line.quality !== "frontier" && routedId !== modelId ? routedId : null;
  const steps: { lever: Lever; next: (c: Config) => Config | null }[] = [
    { lever: "downgrade", next: (c) => ({ ...c, alloc: all(modelId) }) },
    {
      lever: "routing",
      next: (c) =>
        routed === null
          ? null
          : {
              ...c,
              alloc: [
                { modelId, share: 1 - share },
                { modelId: routed, share },
              ],
            },
    },
    {
      lever: "caching",
      next: (c) => ({ ...c, opts: { ...c.opts, explicitCaching: true } }),
    },
    // ponytail: batch is all-or-nothing per line (the whole batchable share or
    // none), and a batch already in use is never switched off even if caching
    // alone would be cheaper; searching the batched fraction would fix both.
    {
      lever: "batch",
      next: (c) => ({ ...c, opts: { ...c.opts, batch: true } }),
    },
  ];

  let config: Config = {
    alloc: all(line.modelId),
    opts: { batch: line.usesBatch, explicitCaching: line.usesCaching },
  };
  const currentCost = costOf(line, config.alloc, config.opts, data);
  let cost = currentCost;
  const raw = { downgrade: 0, routing: 0, caching: 0, batch: 0 };
  const costEntering = { ...raw };
  const priced = (c: Config) => ({
    config: c,
    hitRates: hitRates(line, c, data),
  });
  const math = [
    mathStep("baseline", line, { ...priced(config), costs: { cost } }, data),
  ];
  for (const { lever, next } of steps) {
    costEntering[lever] = cost;
    const n = next(config);
    if (n === null) continue;
    const trial = costOf(line, n.alloc, n.opts, data);
    const applied = trial < cost || lever === "downgrade";
    const before = config.alloc;
    if (applied) {
      raw[lever] = cost - trial;
      [config, cost] = [n, trial];
    }
    const costs = {
      costBefore: costEntering[lever],
      costIfApplied: trial,
      applied: applied ? "yes" : "no",
      cost,
    };
    const step = { ...priced(n), costs, alsoFrom: before };
    math.push(mathStep(lever, line, step, data));
  }

  const meterlineSaving = cost * data.meterlineDiscount;
  const costs = {
    optimisedCost: cost,
    meterlineDiscount: data.meterlineDiscount,
    meterlineSaving,
    cost: cost - meterlineSaving,
  };
  math.push(mathStep("meterline", line, { ...priced(config), costs }, data));
  return {
    lineId: line.id,
    currentModelId: line.modelId,
    recommendedModelId: modelId,
    routedModelId: config.alloc[1]?.modelId ?? null, // a second share only if routing was kept
    routedShare: config.alloc[1]?.share ?? 0,
    currentCost,
    optimisedCost: cost,
    meterlineSaving,
    costEntering,
    math,
    raw,
  };
}

export function runLine(line: WorkloadLine, data: EngineData): LineResult {
  const today = { batch: line.usesBatch, explicitCaching: line.usesCaching };
  const routedId = routedModel(line, today, data);
  const pool = candidates(line, data);
  const runs = [line.modelId, ...pool.filter((id) => id !== line.modelId)]
    .map((id) => runFor(line, id, routedId, data))
    .sort(byCost(line, data));
  const { raw, ...chosen } = runs[0];
  const { savings, carry, paidOffBy } = settle(raw);
  // The chosen run costs no more than the current model's own run, so a
  // costlier switch is always absorbed by the later levers.
  if (carry < -tolerance(chosen.currentCost))
    throw new Error(`Line ${line.id}: switch cost not absorbed (${carry})`);
  const switched = chosen.recommendedModelId !== line.modelId;
  const applied = LEVERS.filter((l) =>
    l === "downgrade" ? switched : raw[l] > 0,
  );
  const options = runs
    .filter((r) => pool.includes(r.recommendedModelId))
    .slice(0, 3)
    .map((r) => ({
      modelId: r.recommendedModelId,
      monthlyCost: r.optimisedCost,
      tier: tierOf(r.recommendedModelId, line.task, data) ?? "none",
      tradeOff: tradeOff(line, r.recommendedModelId, data),
    }));
  const result = { ...chosen, savings };
  return {
    ...result,
    reason: reasonFor(line, result, applied, pool, data),
    notes: notesFor(line, chosen.recommendedModelId, paidOffBy, data),
    options,
  };
}
