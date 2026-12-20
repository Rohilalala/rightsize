import type { EngineData, ModelPrice, Tier } from "@/data/types";
import { type Allocation, type CostOptions, costOf } from "@/engine/cost";
import {
  ALLOWED_TIERS,
  byCost,
  candidates,
  modelOf,
  routedModel,
  tierOf,
} from "@/engine/select";
import type { WorkloadLine } from "@/schema/workload";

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

type Run = Omit<LineResult, "reason" | "notes" | "options">;
type Inputs = Record<string, number | string>;
interface State {
  alloc: Allocation[];
  opts: CostOptions;
}

const LONG_PROMPT = 100_000; // input tokens
const TRADE_OFF = {
  current: "No change.",
  sameProvider:
    "Same provider and SDK: only the model ID changes, so test quality on your own prompts first.",
  otherProvider:
    "Different provider: a new SDK, API key, and rate limits to set up.",
  openWeight:
    "Open-weight model on a hosted provider: a new account and rate limits, and output can vary between hosts.",
};

// Steps priced at the batch and caching used today show list prices.
const listPrice = {
  inputs: (m: ModelPrice): Inputs => ({
    inputPerM: m.inputPerM,
    outputPerM: m.outputPerM,
  }),
  urls: (m: ModelPrice) => [m.sourceUrl, m.caching.sourceUrl, m.batchSourceUrl],
};
// Per step: the formula shown, each model's numbers, and their sources.
const STEPS: Record<
  MathStep["step"],
  {
    formula: string;
    inputs: (m: ModelPrice) => Inputs;
    urls: (m: ModelPrice) => (string | undefined)[];
  }
> = {
  baseline: {
    formula:
      "requests × (input tokens × input $/1M + output tokens × output $/1M) ÷ 1M, with the batch and caching used today",
    ...listPrice,
  },
  downgrade: {
    formula:
      "the same requests priced on the recommended model, batch and caching unchanged",
    ...listPrice,
  },
  routing: {
    formula:
      "routed share of requests on the routed model + the rest on the recommended model",
    ...listPrice,
  },
  batch: {
    formula:
      "batchable share at list price × (1 − batch discount); batched requests get no caching",
    inputs: (m) => ({ batchDiscount: m.batchDiscount ?? "none" }),
    urls: (m) => [m.sourceUrl, m.batchSourceUrl],
  },
  caching: {
    formula:
      "cached prefix of real-time requests at hit rate × read $/1M + (1 − hit rate) × write $/1M, hit rate = 1 − e^(−requests per cache lifetime)",
    inputs: ({ caching: c, inputPerM }): Inputs =>
      c.kind === "none"
        ? { caching: "none" }
        : {
            caching: c.kind,
            readPerM: c.readPerM ?? inputPerM,
            writePerM: c.writePerM ?? inputPerM,
            ttlSeconds: c.ttlSeconds ?? 0,
          },
    urls: (m) => [m.sourceUrl, m.caching.sourceUrl],
  },
  meterline: {
    formula: "optimised cost × committed-capacity discount",
    inputs: () => ({}),
    urls: (m) => [m.sourceUrl],
  },
};

const all = (modelId: string): Allocation[] => [{ modelId, share: 1 }];

function mathStep(
  step: MathStep["step"],
  alloc: Allocation[],
  extra: Inputs,
  data: EngineData,
  extraUrls: string[] = [],
): MathStep {
  const models = [...new Set(alloc.map((a) => modelOf(a.modelId, data)))];
  const inputs: Inputs = { ...extra };
  for (const m of models)
    for (const [k, v] of Object.entries(STEPS[step].inputs(m)))
      inputs[`${m.id}.${k}`] = v;
  const urls = models.flatMap(STEPS[step].urls).concat(extraUrls);
  return {
    step,
    formula: STEPS[step].formula,
    inputs,
    sourceUrls: [...new Set(urls.filter((u): u is string => !!u))],
    checkedOn: models.reduce((d, m) => (m.checkedOn > d ? m.checkedOn : d), ""),
  };
}

// The four levers in order with `modelId` as the recommendation. A lever is
// kept only if it lowers the cost; the downgrade is always made so the run
// prices `modelId` (runLine only picks runs where it did not raise the cost).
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
  const savings = { downgrade: 0, routing: 0, batch: 0, caching: 0 };
  const costEntering = { ...savings };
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
      savings[lever] = cost - after;
      [state, cost] = [n, after];
    }
    const urls = lever === "routing" ? [data.routingSourceUrl] : [];
    const io = { ...extra, costBefore: costEntering[lever], costAfter: cost };
    math.push(mathStep(lever, involved, io, data, urls));
  }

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
  };
}

function reasonFor(
  line: WorkloadLine,
  r: Run,
  pool: string[],
  data: EngineData,
) {
  const cur = modelOf(line.modelId, data).name;
  const need = `tier ${ALLOWED_TIERS[line.quality].join(" or ")} for ${line.task} tasks`;
  const pct =
    r.currentCost > 0
      ? Math.round((100 * (r.currentCost - r.optimisedCost)) / r.currentCost)
      : 0;
  if (r.recommendedModelId !== line.modelId) {
    const rec = modelOf(r.recommendedModelId, data).name;
    const tier = tierOf(r.recommendedModelId, line.task, data);
    return `Switch from ${cur} to ${rec}: it is rated tier ${tier} for ${line.task} tasks, which meets the requirement, and with every lever applied this line costs ${pct}% less.`;
  }
  return pool.includes(line.modelId)
    ? `Keep ${cur}: it is the cheapest model rated ${need}; the other levers cut this line's cost by ${pct}%.`
    : `Keep ${cur}: no model rated ${need} would cost less; the other levers cut this line's cost by ${pct}%.`;
}

function notesFor(line: WorkloadLine, recId: string, data: EngineData) {
  const cur = modelOf(line.modelId, data);
  const allowed = ALLOWED_TIERS[line.quality];
  const tier = tierOf(cur.id, line.task, data);
  const notes: string[] = [];
  if (recId === cur.id && tier !== undefined && !allowed.includes(tier)) {
    const rated = tier === "none" ? "not recommended" : `tier ${tier}`;
    notes.push(
      `${cur.name} is rated ${rated} for ${line.task} tasks, below the tier ${allowed.join(" or ")} this line asks for, and was kept.`,
    );
  }
  if (line.inputTokens > LONG_PROMPT)
    notes.push(
      "Prompts are over 100,000 tokens: some providers charge more for long prompts, and this estimate uses base rates, so it may be low.",
    );
  for (const m of new Set([cur, modelOf(recId, data)])) {
    if (m.retiresOn)
      notes.push(
        `${m.name} has a provider-published shutdown date: ${m.retiresOn}.`,
      );
    if (m.note) notes.push(m.note);
  }
  return notes;
}

function tradeOff(line: WorkloadLine, id: string, data: EngineData): string {
  if (id === line.modelId) return TRADE_OFF.current;
  const { provider } = modelOf(id, data);
  if (provider === modelOf(line.modelId, data).provider)
    return TRADE_OFF.sameProvider;
  return provider === "open_weight"
    ? TRADE_OFF.openWeight
    : TRADE_OFF.otherProvider;
}

export function runLine(line: WorkloadLine, data: EngineData): LineResult {
  const today = { batch: line.usesBatch, explicitCaching: line.usesCaching };
  const routedId = routedModel(line, today, data);
  const pool = candidates(line, data);
  const runs = [line.modelId, ...pool.filter((id) => id !== line.modelId)]
    .map((id) => runFor(line, id, routedId, data))
    .sort(byCost(line, data));
  // ponytail: a model that costs more than the current one before batch and
  // caching is never recommended, even if those levers would make it cheaper
  // overall; showing that would need a negative downgrade bar. The current
  // model's own run always qualifies (its downgrade saving is exactly 0).
  const [chosen] = runs.filter((r) => r.savings.downgrade >= 0);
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
    notes: notesFor(line, chosen.recommendedModelId, data),
    options,
  };
}
