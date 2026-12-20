import type { EngineData, Tier } from "@/data/types";
import { type Allocation, type CostOptions, costOf } from "@/engine/cost";
import {
  type Inputs,
  mathStep,
  notesFor,
  reasonFor,
  tradeOff,
} from "@/engine/explain";
import { byCost, candidates, routedModel, tierOf } from "@/engine/select";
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

// A run also returns its unabsorbed switch cost and the levers that paid it off.
type Run = Omit<LineResult, "reason" | "notes" | "options"> & {
  carry: number;
  paidOffBy: Lever[];
};
interface State {
  alloc: Allocation[];
  opts: CostOptions;
}

const LEVERS: Lever[] = ["downgrade", "routing", "batch", "caching"];
const all = (modelId: string): Allocation[] => [{ modelId, share: 1 }];

// Raw step deltas → savings that are never negative yet still sum to the
// total: a costlier model switch is carried into the levers after it.
function settle(raw: Record<Lever, number>) {
  const savings = { downgrade: 0, routing: 0, batch: 0, caching: 0 };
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

// The four levers in order with `modelId` as the recommendation. The model
// switch is always made; every other lever is kept only if it lowers the cost.
function runFor(
  line: WorkloadLine,
  modelId: string,
  routedId: string | null,
  data: EngineData,
): Run {
  const share = data.routingEasyShare[line.task];
  const routed =
    line.quality !== "frontier" && routedId !== modelId ? routedId : null;
  const steps: {
    lever: Lever;
    next: (s: State) => State | null;
    in: Inputs;
  }[] = [
    {
      lever: "downgrade",
      next: (s) => ({ ...s, alloc: all(modelId) }),
      in: {},
    },
    {
      lever: "routing",
      next: (s) =>
        routed === null
          ? null
          : {
              ...s,
              alloc: [
                { modelId, share: 1 - share },
                { modelId: routed, share },
              ],
            },
      in: { routedShare: share },
    },
    {
      lever: "batch",
      next: (s) => ({ ...s, opts: { ...s.opts, batch: true } }),
      in: { batchableShare: line.batchableShare },
    },
    {
      lever: "caching",
      next: (s) => ({ ...s, opts: { ...s.opts, explicitCaching: true } }),
      in: { cachedPrefixShare: line.cachedPrefixShare },
    },
  ];

  let state: State = {
    alloc: all(line.modelId),
    opts: { batch: line.usesBatch, explicitCaching: line.usesCaching },
  };
  const currentCost = costOf(line, state.alloc, state.opts, data);
  let cost = currentCost;
  const raw = { downgrade: 0, routing: 0, batch: 0, caching: 0 };
  const costEntering = { ...raw };
  const { requestsPerMonth, inputTokens, outputTokens } = line;
  const math = [
    mathStep(
      "baseline",
      state.alloc,
      { requestsPerMonth, inputTokens, outputTokens, cost },
      data,
    ),
  ];
  for (const { lever, next, in: extra } of steps) {
    costEntering[lever] = cost;
    const n = next(state);
    if (n === null) continue;
    const after = costOf(line, n.alloc, n.opts, data);
    const involved = [...state.alloc, ...n.alloc];
    if (after < cost || lever === "downgrade") {
      raw[lever] = cost - after;
      [state, cost] = [n, after];
    }
    const urls = lever === "routing" ? [data.routingSourceUrl] : [];
    const io = { ...extra, costBefore: costEntering[lever], costAfter: cost };
    math.push(mathStep(lever, involved, io, data, urls));
  }

  const { savings, carry, paidOffBy } = settle(raw);
  const meterlineSaving = cost * data.meterlineDiscount;
  const { meterlineDiscount } = data;
  const io = { optimisedCost: cost, meterlineDiscount, meterlineSaving };
  math.push(mathStep("meterline", state.alloc, io, data));
  return {
    lineId: line.id,
    currentModelId: line.modelId,
    recommendedModelId: modelId,
    routedModelId: state.alloc[1]?.modelId ?? null, // a second share only if routing was kept
    routedShare: state.alloc[1]?.share ?? 0,
    currentCost,
    optimisedCost: cost,
    meterlineSaving,
    savings,
    costEntering,
    math,
    carry,
    paidOffBy,
  };
}

export function runLine(line: WorkloadLine, data: EngineData): LineResult {
  const today = { batch: line.usesBatch, explicitCaching: line.usesCaching };
  const routedId = routedModel(line, today, data);
  const pool = candidates(line, data);
  const runs = [line.modelId, ...pool.filter((id) => id !== line.modelId)]
    .map((id) => runFor(line, id, routedId, data))
    .sort(byCost(line, data));
  const { carry, paidOffBy, ...chosen } = runs[0];
  // The chosen run costs no more than the current model's own run, so a
  // costlier switch is always absorbed by the later levers.
  if (carry < -1e-9)
    throw new Error(`Line ${line.id}: switch cost not absorbed (${carry})`);
  const options = runs
    .filter((r) => pool.includes(r.recommendedModelId))
    .slice(0, 3)
    .map((r) => ({
      modelId: r.recommendedModelId,
      monthlyCost: r.optimisedCost,
      tier: tierOf(r.recommendedModelId, line.task, data) ?? "none",
      tradeOff: tradeOff(line, r.recommendedModelId, data),
    }));
  return {
    ...chosen,
    reason: reasonFor(line, chosen, pool, data),
    notes: notesFor(line, chosen.recommendedModelId, paidOffBy, data),
    options,
  };
}
