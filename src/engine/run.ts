import type { EngineData, ModelPrice, Tier } from "@/data/types";
import {
  type Allocation,
  CHANGE,
  type CostOptions,
  costOf,
  hitRate,
  pricesFor,
  type Reading,
  TODAY,
} from "@/engine/cost";
import {
  batchCacheProvider,
  cautions,
  mathStep,
  notesFor,
  reasonFor,
  tradeOff,
  unfitReason,
} from "@/engine/explain";
import {
  byCost,
  byCostThenTier,
  candidates,
  meetsTier,
  modelOf,
  newerVersion,
  overLimit,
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
  notes: string[]; // about this line
  priceNotes: string[]; // the models' own pricing notes, each text once
  options: ModelOption[];
  math: MathStep[];
  // Set only when the requests do not fit today's model: no recommendation,
  // every cost and saving 0, so the line drops out of the totals. The server
  // refuses to store a report with such a line (the form blocks it first),
  // so stored reports never carry it; it guards direct engine callers.
  unassessed?: true;
  // Set only when the recommended model is today's own newer version, below
  // the rating the line asks for (`newerVersion` in select.ts).
  newerVersion?: true;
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

// A run keeps raw step deltas and its final config; runLine settles the
// deltas for the chosen run only.
type Run = Omit<
  LineResult,
  "reason" | "notes" | "priceNotes" | "options" | "savings"
> & {
  raw: Record<Lever, number>;
  plan: Config;
};

// Running a batch in use in real time, to cache it, is worth raising only for
// this much of the line's cost at that step.
const REAL_TIME_MIN_GAIN = 0.05;

// The line with only the switches today's model offers: a stored "uses batch"
// on a model with no batch API is not a batch in use.
function offered(line: WorkloadLine, m: ModelPrice): WorkloadLine {
  return {
    ...line,
    usesBatch: line.usesBatch && m.batchDiscount !== null,
    usesCaching: line.usesCaching && m.caching.kind === "explicit",
  };
}

// Lever order. Caching comes before batch because, in a change, batched
// requests get no cache prices, so batch must beat the cost that already
// includes caching.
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

// Whether `c` leaves off a batch the line runs today, on a model that has one.
const dropsBatch = (line: WorkloadLine, c: Config, data: EngineData) =>
  !c.opts.batch &&
  line.usesBatch &&
  line.batchableShare > 0 &&
  c.alloc.some((a) => modelOf(a.modelId, data).batchDiscount !== null);

const todayOpts = (line: WorkloadLine): CostOptions => ({
  batch: line.usesBatch,
  explicitCaching: line.usesCaching,
});

// Whether switches `a` and `b` price `m` differently on this line: a switch
// counts only where the model offers it and the line can use it.
function differ(
  m: ModelPrice,
  line: WorkloadLine,
  a: CostOptions,
  b: CostOptions,
): boolean {
  const batch = m.batchDiscount !== null && line.batchableShare > 0;
  const cache = m.caching.kind === "explicit" && line.cachedPrefixShare > 0;
  return (
    (batch && a.batch !== b.batch) ||
    (cache && a.explicitCaching !== b.explicitCaching)
  );
}

// How the recommended model reads each open point when it is from today's
// provider and host: the cheap way only where that same point is open, or
// documented to apply, for today's model too. Its own published figures always
// stand (cost.ts applies a reading only to what is open).
function sharedReading(m: ModelPrice, today: ModelPrice): Reading {
  const c = today.caching;
  const inBatch = (x: typeof c.withBatch) =>
    x !== undefined && x !== "separate";
  return {
    lifetime: !!c.ttlAssumed,
    minimum: !!c.minPrefixAssumed || c.minPrefixOf === "unclear",
    batch:
      m.caching.withBatch === "unstated"
        ? c.withBatch === "unstated"
        : inBatch(c.withBatch),
    offPeak: !!today.offPeak,
  };
}

// Whether `m` lists no dearer than `today` on input and on output, at the band
// this line pays. A dearer model can only win on cache hits we have assumed.
function noDearer(m: ModelPrice, today: ModelPrice, line: WorkloadLine) {
  const a = pricesFor(m, line);
  const b = pricesFor(today, line);
  return a.inputPerM <= b.inputPerM && a.outputPerM <= b.outputPerM;
}

// The share of a config on today's model with today's switches is the
// visitor's own traffic, the same bill they pay now: today's reading. The
// recommended model's share (`first`), from today's provider and host, at list
// prices no higher and on today's switches, takes the cheap reading point by
// point, so one unknown is not read two ways. Every other share is a change:
// all cautious.
function readingOf(
  line: WorkloadLine,
  modelId: string,
  opts: CostOptions,
  data: EngineData,
  first: boolean,
): Reading {
  const m = modelOf(modelId, data);
  const today = modelOf(line.modelId, data);
  const own = modelId === line.modelId;
  const near =
    first &&
    m.provider === today.provider &&
    m.host === today.host &&
    noDearer(m, today, line);
  if (!own && !near) return CHANGE;
  if (differ(m, line, opts, todayOpts(line))) return CHANGE;
  return own ? TODAY : sharedReading(m, today);
}

// Whether `n` prices differently from `c`. A step that changes nothing is not
// repriced, so it shows no cost of its own.
function changes(
  line: WorkloadLine,
  c: Config,
  n: Config,
  data: EngineData,
): boolean {
  if (c.alloc !== n.alloc) return true;
  return c.alloc.some((a) =>
    differ(modelOf(a.modelId, data), line, c.opts, n.opts),
  );
}

// The monthly bill for `c`, each share at its own reading. A share of today's
// traffic left on today's model costs at least today's price a request, as a
// smaller share can only hit the cache less, and exactly today's price when
// the hit rate does not depend on volume (src/engine/grade.test.ts checks
// both). The guard below stops any change from undercutting today's price.
function priceOf(
  line: WorkloadLine,
  c: Config,
  todayCost: number,
  data: EngineData,
): number {
  let sum = 0;
  for (const [i, a] of c.alloc.entries()) {
    const reading = readingOf(line, a.modelId, c.opts, data, i === 0);
    const part = costOf(line, [a], c.opts, data, reading);
    if (
      reading === TODAY &&
      a.modelId === line.modelId &&
      part < a.share * todayCost - tolerance(todayCost)
    )
      throw new Error(`Line ${line.id}: kept share priced below today`);
    sum += part;
  }
  return sum;
}

// Each model's reading and cache hit rate under `c`, for the math trail.
function priced(line: WorkloadLine, c: Config, data: EngineData) {
  const readings: Record<string, Reading> = {};
  const hitRates: Record<string, number> = {};
  for (const [i, { modelId, share }] of c.alloc.entries()) {
    const reading = readingOf(line, modelId, c.opts, data, i === 0);
    readings[modelId] = reading;
    hitRates[modelId] = hitRate(
      modelOf(modelId, data),
      line,
      share,
      c.opts,
      reading,
    );
  }
  return { config: c, readings, hitRates };
}

// The four levers in order with `modelId` as the recommendation and, when
// `routedId` is given, the easy share routed to it. The model switch and that
// routing are always made; caching and batch are kept only if they lower the
// cost. runLine decides whether to route by running both ways.
// A step may offer more than one way to make it: the first is the step itself,
// and another replaces it only if it ends REAL_TIME_MIN_GAIN cheaper still.
// ponytail: caching, then batch, is each kept greedily at the flags left by
// the steps before it, not chosen by searching every combination of the two.
function runFor(
  line: WorkloadLine,
  modelId: string,
  routedId: string | null,
  data: EngineData,
): Run {
  const share = data.routingEasyShare[line.task];
  const steps: { lever: Lever; next: (c: Config) => Config[] }[] = [
    // Keeping today's model changes nothing: the same config, not repriced.
    {
      lever: "downgrade",
      next: (c) => [
        modelId === line.modelId ? c : { ...c, alloc: all(modelId) },
      ],
    },
    {
      lever: "routing",
      next: (c) =>
        routedId === null
          ? []
          : [
              {
                ...c,
                alloc: [
                  { modelId, share: 1 - share },
                  { modelId: routedId, share },
                ],
              },
            ],
    },
    {
      lever: "caching",
      // Someone batching today may be better off caching in real time, so that
      // is tried too, where the prompt has a part to cache.
      next: (c) => {
        const on = { ...c, opts: { ...c.opts, explicitCaching: true } };
        const realTime = { ...on, opts: { ...on.opts, batch: false } };
        return line.usesBatch && line.cachedPrefixShare > 0
          ? [on, realTime]
          : [on];
      },
    },
    // ponytail: batch is all-or-nothing per line (the whole batchable share or
    // none); searching the batched fraction would fix that.
    {
      lever: "batch",
      next: (c) => [{ ...c, opts: { ...c.opts, batch: true } }],
    },
  ];

  let config: Config = { alloc: all(line.modelId), opts: todayOpts(line) };
  // Today's bill at the readings that make it lowest (costOf). A step that
  // changes nothing is not repriced, so the current model's own run never
  // costs more than today; every other step is kept only if it ends lower (or
  // is undone by runLine), so no run chosen costs more than today either.
  // Today's traffic left on today's model is priced at today's reading at its
  // own, smaller volume: never below today's price a request (priceOf), and
  // above it where a published cache lifetime makes its hit rate fall.
  const currentCost = costOf(line, config.alloc, config.opts, data, TODAY);
  let cost = currentCost;
  const raw = { downgrade: 0, routing: 0, caching: 0, batch: 0 };
  const costEntering = { ...raw };
  const math = [
    mathStep(
      "baseline",
      line,
      { ...priced(line, config, data), costs: { cost } },
      data,
    ),
  ];
  for (const { lever, next } of steps) {
    costEntering[lever] = cost;
    const ways = next(config);
    if (ways.length === 0) continue;
    const before = config.alloc;
    let best: { n: Config; trial: number } | undefined;
    for (const [i, n] of ways.entries()) {
      if (!changes(line, config, n, data)) continue;
      const trial = priceOf(line, n, currentCost, data);
      const beat = Math.min(cost, best?.trial ?? cost);
      // The other way replaces the step itself only for a gain worth raising.
      const worth =
        beat - trial > tolerance(beat) &&
        beat - trial >= REAL_TIME_MIN_GAIN * cost;
      if (i === 0 || worth) best = { n, trial };
    }
    if (best === undefined) {
      const costs = { costBefore: cost, applied: "no", cost };
      const step = { ...priced(line, config, data), costs, alsoFrom: before };
      math.push(mathStep(lever, line, step, data));
      continue;
    }
    const { n, trial } = best;
    const forced = lever === "downgrade" || lever === "routing";
    const applied = trial < cost || forced;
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
    const step = { ...priced(line, n, data), costs, alsoFrom: before };
    math.push(mathStep(lever, line, step, data));
  }

  const meterlineSaving = cost * data.meterlineDiscount;
  const costs = {
    optimisedCost: cost,
    meterlineDiscount: data.meterlineDiscount,
    meterlineSaving,
    cost: cost - meterlineSaving,
  };
  math.push(
    mathStep("meterline", line, { ...priced(line, config, data), costs }, data),
  );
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
    plan: config,
  };
}

// The kept run, its routing step showing the final cost with and without
// routing. math is baseline, downgrade, routing, …: routing sits at index 2.
function decided(kept: Run, routed: Run, plain: Run): Run {
  const step = routed.math[2];
  const verdict = {
    ...step,
    inputs: {
      ...step.inputs,
      ...(kept === plain
        ? { applied: "no", cost: plain.costEntering.routing }
        : {}),
      finalCostWithRouting: routed.optimisedCost,
      finalCostWithoutRouting: plain.optimisedCost,
    },
  };
  const math = kept.math.filter((s) => s.step !== "routing");
  math.splice(2, 0, verdict);
  return { ...kept, math };
}

// A line whose requests do not fit today's model: no recommendation, and
// nothing priced, so it adds nothing to the totals or the grade.
function unassessed(
  line: WorkloadLine,
  over: NonNullable<ReturnType<typeof overLimit>>,
  data: EngineData,
): LineResult {
  const m = modelOf(line.modelId, data);
  const zero = { downgrade: 0, routing: 0, caching: 0, batch: 0 };
  return {
    lineId: line.id,
    currentModelId: line.modelId,
    recommendedModelId: line.modelId,
    routedModelId: null,
    routedShare: 0,
    currentCost: 0,
    optimisedCost: 0,
    meterlineSaving: 0,
    savings: { ...zero },
    costEntering: { ...zero },
    reason: unfitReason(m, over),
    notes: cautions(m),
    priceNotes: m.note ? [m.note] : [],
    options: [],
    math: [],
    unassessed: true,
  };
}

export function runLine(input: WorkloadLine, data: EngineData): LineResult {
  const line = offered(input, modelOf(input.modelId, data));
  const over = overLimit(modelOf(line.modelId, data), line);
  if (over !== null) return unassessed(line, over, data);
  const pool = candidates(line, data);
  // Models meet the requirement, but none can take requests this long.
  const ruledOut =
    pool.length === 0 &&
    data.snapshot.models.some((m) => meetsTier(m, line, data));
  const rated = candidates({ ...line, quality: "cheapest" }, data); // A, B or C
  // Each model on its own, every lever but routing: the current model, then
  // every rated one (the pool is a subset of them).
  const alone = [
    line.modelId,
    ...rated.filter((id) => id !== line.modelId),
  ].map((id) => runFor(line, id, null, data));
  // Routing target: the rated model that ends cheapest on its own.
  // ponytail: one target per line, picked by its cost alone; at the routed
  // share's lower volume a model with a longer cache lifetime can be a slightly
  // better partner. Trying every rated model as the target would close that.
  const target =
    alone
      .filter((r) => rated.includes(r.recommendedModelId))
      .sort(byCost(line, data))[0]?.recommendedModelId ?? null;
  // Run each model with and without routing; keep routing only if the line
  // ends cheaper with it (a tie keeps the run without).
  const best = (plain: Run): Run => {
    const id = plain.recommendedModelId;
    if (line.quality === "frontier" || target === null || target === id)
      return plain;
    const routed = runFor(line, id, target, data);
    const gain = plain.optimisedCost - routed.optimisedCost;
    const keep = gain > tolerance(plain.optimisedCost) ? routed : plain;
    return decided(keep, routed, plain);
  };
  const runs = alone
    .filter(
      (r) =>
        r.recommendedModelId === line.modelId ||
        pool.includes(r.recommendedModelId),
    )
    .map(best)
    .sort(byCost(line, data));
  // An older model we have not rated: its own newer version may be rated below
  // the requirement. It is recommended only when no model that meets the
  // requirement costs less than today and it costs less than keeping the older
  // one; otherwise a cheaper one is only named (notesFor). Of two newer
  // versions at one cost, the higher-rated one.
  const newer = alone
    .filter(
      (r) =>
        !pool.includes(r.recommendedModelId) &&
        newerVersion(r.recommendedModelId, line, data),
    )
    .map(best)
    .sort(byCostThenTier(line, data))
    .find(
      (r) =>
        runs[0].optimisedCost - r.optimisedCost >
        tolerance(runs[0].optimisedCost),
    );
  const meets = runs.some(
    (r) =>
      pool.includes(r.recommendedModelId) &&
      r.currentCost - r.optimisedCost > tolerance(r.currentCost),
  );
  const upgrade = meets ? undefined : newer;
  const named = meets ? newer : undefined;
  if (upgrade) runs.unshift(upgrade);
  const { raw, plan, ...chosen } = runs[0];
  const { savings, carry, paidOffBy } = settle(raw);
  // The chosen run costs no more than the current model's own run, and routing
  // is kept only when it ends cheaper than the same model without it, so a
  // costlier switch or routing step is always absorbed by the later levers.
  if (carry < -tolerance(chosen.currentCost))
    throw new Error(`Line ${line.id}: switch cost not absorbed (${carry})`);
  const switched = chosen.recommendedModelId !== line.modelId;
  const applied = LEVERS.filter((l) =>
    l === "downgrade"
      ? switched
      : l === "routing"
        ? chosen.routedModelId !== null
        : raw[l] > 0,
  );
  const costlier = LEVERS.filter((l) => raw[l] < 0);
  const options = runs
    .filter((r) => r === upgrade || pool.includes(r.recommendedModelId))
    .slice(0, 3)
    .map((r) => ({
      modelId: r.recommendedModelId,
      monthlyCost: r.optimisedCost,
      tier: tierOf(r.recommendedModelId, line.task, data) ?? "none",
      tradeOff: tradeOff(
        line,
        r.recommendedModelId,
        data,
        r.optimisedCost < r.currentCost - tolerance(r.currentCost),
      ),
    }));
  const result = { ...chosen, savings };
  const stopsBatch = dropsBatch(line, plan, data);
  const recommended = modelOf(chosen.recommendedModelId, data);
  // The provider to tell them to keep the batch with: the recommended model's
  // alone, where its page says cache prices apply inside a batch too.
  const keepWith = stopsBatch ? batchCacheProvider(recommended) : undefined;
  // A switch keeping would have matched: only off an ending model (byCost).
  const keepTies =
    switched &&
    runs.some(
      (r) =>
        r.recommendedModelId === line.modelId &&
        r.optimisedCost - chosen.optimisedCost <=
          tolerance(chosen.optimisedCost),
    );
  return {
    ...result,
    reason: reasonFor(
      line,
      result,
      applied,
      pool,
      ruledOut,
      stopsBatch && keepWith === undefined,
      keepTies,
      data,
    ),
    notes: notesFor(
      line,
      chosen,
      { costlier, by: paidOffBy },
      options.length > 0,
      ruledOut,
      readingOf(line, chosen.recommendedModelId, plan.opts, data, true),
      stopsBatch ? { keepWith } : undefined,
      named && {
        modelId: named.recommendedModelId,
        cost: named.optimisedCost,
      },
      data,
    ),
    // Each model's own note: current, recommended, then routed, once per text.
    priceNotes: [
      ...new Set(
        [line.modelId, chosen.recommendedModelId, chosen.routedModelId].flatMap(
          (id) => (id === null ? [] : (modelOf(id, data).note ?? [])),
        ),
      ),
    ],
    options,
    ...(upgrade ? { newerVersion: true as const } : {}),
  };
}
