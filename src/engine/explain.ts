import {
  type EngineData,
  inputOnly,
  type ModelPrice,
  type Provider,
} from "@/data/types";
import {
  type Allocation,
  caches,
  cachingOn,
  hitRate,
  minimumOn,
  offPeakFactor,
  pastBand,
  prefixTokens,
  pricesFor,
  type Reading,
  sharingRequests,
  TODAY as TODAY_READING,
} from "@/engine/cost";
import type { Config, Lever, LineResult, MathStep } from "@/engine/run";
import {
  ALLOWED_TIERS,
  ending,
  modelOf,
  type overLimit,
  tierOf,
  tolerance,
} from "@/engine/select";
import { formatUsd, percentOf } from "@/schema/figures";
import { TASK_WORDS, TIER_WORDS } from "@/schema/labels";
import type { QualityReq, WorkloadLine } from "@/schema/workload";

// Words and the math trail for a line. Every cost here comes from run.ts.

type Inputs = Record<string, number | string>;
export interface StepNumbers {
  config: Config; // the model split and switches this step priced
  readings: Record<string, Reading>; // per model ID: how open points are read
  hitRates: Record<string, number>; // per model ID
  costs: Inputs; // the step's costs, from run.ts
  alsoFrom?: Allocation[]; // models priced before the step (sources only)
}

export const TRADE_OFF = {
  current: "Keep this model and apply the other changes.",
  unchanged: "No change needed.",
  ending: "No other change lowers its cost, and this model is ending.",
  sameProvider:
    "Same provider: no new account or SDK. Test quality on your own prompts first.",
  otherProvider:
    "Different provider: a new SDK, API key, and rate limits to set up.",
  openWeight:
    "Open-weight model on a hosted provider: a new account and rate limits, and output can vary between hosts.",
};
const LEVER_WORDS: Record<Lever, string> = {
  downgrade: "the model switch",
  routing: "routing",
  caching: "caching",
  batch: "batch",
};
const and = (xs: string[]) => new Intl.ListFormat("en").format(xs);
const count = (n: number) => n.toLocaleString("en");
// Providers whose own pages say cache prices apply inside a batch and that a
// cache hit is not guaranteed (Anthropic: "best-effort" in batches). Read their
// caching pages before adding one (src/data/snapshot.test.ts).
export const BATCH_CACHE_PROVIDERS: Partial<Record<Provider, string>> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
};
// The provider whose page says `m` gets cache prices inside a batch too, or
// nothing where it has no batch or no such page.
export function batchCacheProvider(m: ModelPrice): string | undefined {
  const { withBatch } = m.caching;
  const both = withBatch === "combines" || withBatch === "cache_full_price";
  return m.batchDiscount !== null && both
    ? BATCH_CACHE_PROVIDERS[m.provider]
    : undefined;
}
// The note for a plan priced in real time on a line that batches today. Where
// `m`'s batch can keep its cache prices, stopping it would be the wrong advice:
// keep the batch and watch the hits. A model that caches by itself has nothing
// to turn on.
function batchNote(m: ModelPrice, keepWith: string | undefined): string {
  if (keepWith === undefined)
    return "This plan stops the batch you run today: with caching on, sending these requests in real time costs less than batching them without it.";
  const todo =
    m.caching.kind === "automatic"
      ? `Keep your batch and check its cache hits: ${m.name} caches repeated text automatically.`
      : "Turn caching on, keep your batch, and check its cache hits.";
  return `${todo} ${keepWith} says cache prices also apply inside a batch but does not guarantee the hits. This figure is what these requests cost with caching in real time, so if the hits are poor, send them that way instead.`;
}
// What a requirement accepts, in words: "top tier", "strong or better".
function accepts(quality: QualityReq) {
  const tiers = ALLOWED_TIERS[quality];
  const lowest = TIER_WORDS[tiers[tiers.length - 1]];
  return tiers.length === 1 ? lowest : `${lowest} or better`;
}

const PRICING =
  " Cost = Σ over models of requests × share × per-request cost. The prices are the ones shown with the inputs: a model's long-prompt rates where the input tokens are past its threshold. Where a model has an off-peak factor, its cost is multiplied by it: every price averaged over the week's peak and off-peak hours (1 − off-peak hours ÷ 168 × (1 − off-peak price ÷ peak price)), for evenly spread traffic, on today's bill, and where a DeepSeek model replaces a DeepSeek model; any other change pays the peak price. Per-request list cost = (input tokens × input $/1M + output tokens × output $/1M) ÷ 1M. With batch on, the batchable share pays list × (1 − batch discount); it gets cache prices only on today's bill and on a recommendation read as it is, where the provider allows it, and where the provider lists the same cached price in batch, the cache hits are not discounted. On the other requests, where caching applies, the cached prefix (input tokens × prefix share) pays hit rate × cache read $/1M + (1 − hit rate) × cache write $/1M; explicit caching is skipped if that costs more than list, and no caching applies to a prefix shorter than the model's minimum cacheable prefix, except on today's bill, which uses no minimum where none is published and counts the whole request where the provider words the minimum both ways (as does a recommendation read the same way). Hit rate = 1 − e^(−requests sharing the cache per month ÷ 2,592,000 × cache lifetime in seconds); the requests sharing it are the model's real-time ones, and its batched ones too where they get cache prices.";
// Where a provider leaves a value open (see PRICING_SOURCES.md, Assumptions).
const TODAY =
  " Where a provider leaves a value open, today's bill takes the reading that makes it lowest: no cache minimum where none is published, a minimum worded both ways counted on the whole request, every request a cache hit where no lifetime is published, and cache prices on batched requests unless the provider says the two discounts are separate.";
const CAUTIOUS =
  " Where a provider leaves a value open, a change is priced cautiously: an assumed 1,024-token cache minimum, a minimum worded both ways counted on the prefix, a 300 s cache lifetime, and no cache prices on batched requests. Requests left on today's model with today's switches keep today's price a request, or pay more if their cache hit rate falls with the smaller volume. A recommended model from today's provider and host, at input and output list prices no higher and on today's switches, is read as today's bill is on each open point (cache lifetime, cache minimum, cache prices on batched requests, off-peak hours) that is open, or documented to apply, for today's model too; its own published figures always stand.";
const FORMULA: Record<MathStep["step"], string> = {
  baseline: `Today: the current model with the batch and caching used today.${TODAY}${PRICING}`,
  downgrade: `Every request moves to the recommended model, batch and caching unchanged; always applied. Keeping the current model changes nothing, so it costs today's bill.${CAUTIOUS}${PRICING}`,
  routing: `The routed share of requests moves to the routed model: the model rated ${TIER_WORDS.C} or better for the task that costs least on its own after every lever. Routing is kept only if the line ends cheaper with it, after caching and batch, than without it.${CAUTIOUS}${PRICING}`,
  caching: `Explicit caching turned on; kept only if it lowers the cost. On a line that runs batch today, caching in real time, without the batch discount, is priced too, and taken where it is at least 5% of the line's cost cheaper. Weighed before batch because, in a change, batched requests get no cache prices.${CAUTIOUS}${PRICING}`,
  batch: `The batchable share goes through the batch API; kept only if it lowers the cost that already includes caching.${CAUTIOUS}${PRICING}`,
  meterline:
    "Meterline saving = optimised cost × committed-capacity discount; cost = optimised cost − Meterline saving.",
};

// Every number the step's cost uses, read from the line, the config and the
// price data; per-model keys are prefixed with the model ID.
function configInputs(
  line: WorkloadLine,
  { alloc, opts }: Config,
  readings: Record<string, Reading>,
  hitRates: Record<string, number>,
  data: EngineData,
): Inputs {
  const inputs: Inputs = {
    requestsPerMonth: line.requestsPerMonth,
    inputTokens: line.inputTokens,
    outputTokens: line.outputTokens,
    batch: opts.batch ? "on" : "off",
    batchableShare: line.batchableShare,
    explicitCaching: opts.explicitCaching ? "on" : "off",
    cachedPrefixShare: line.cachedPrefixShare,
  };
  for (const { modelId, share } of alloc) {
    const m = modelOf(modelId, data);
    const { kind, ttlSeconds } = m.caching;
    const put = (key: string, v: number | string) => {
      inputs[`${m.id}.${key}`] = v;
    };
    const reading = readings[m.id];
    put("share", share);
    const rates = pricesFor(m, line);
    put("inputPerM", rates.inputPerM);
    put("outputPerM", rates.outputPerM);
    put("batchDiscount", m.batchDiscount ?? "none");
    const factor = offPeakFactor(m, reading);
    if (factor !== 1) put("offPeakFactor", factor);
    put("caching", kind);
    // The minimum decides whether a prefix is cached: shown wherever caching
    // was considered and a minimum applies, with the cache prices only where
    // caching does.
    if (
      cachingOn(m, opts.explicitCaching) &&
      line.cachedPrefixShare > 0 &&
      minimumOn(m, reading) !== null
    )
      put("cacheMinPrefixTokens", m.caching.minPrefixTokens ?? 0);
    if (caches(m, line, opts.explicitCaching, reading)) {
      put("cacheReadPerM", rates.readPerM);
      put("cacheWritePerM", rates.writePerM);
      // The cheap reading counts every request as a cache hit where no
      // lifetime is published, so the assumed one is not shown as used.
      const everyHit = reading.lifetime && m.caching.ttlAssumed;
      put("cacheTtlSeconds", everyHit ? "not published" : (ttlSeconds ?? 0));
      if (!everyHit)
        put(
          "requestsSharingCache",
          sharingRequests(m, line, share, opts, reading),
        );
      put("cacheHitRate", hitRates[m.id]);
    }
  }
  return inputs;
}

export function mathStep(
  step: MathStep["step"],
  line: WorkloadLine,
  n: StepNumbers,
  data: EngineData,
): MathStep {
  const { alloc } = n.config;
  const models = [
    ...new Set(
      [...(n.alsoFrom ?? []), ...alloc].map((a) => modelOf(a.modelId, data)),
    ),
  ];
  const urls: (string | undefined)[] = models.flatMap((m) => [
    m.sourceUrl,
    pastBand(m, line) ? m.longPrompt?.sourceUrl : undefined,
    m.caching.sourceUrl,
    m.batchSourceUrl,
    m.offPeak?.sourceUrl,
  ]);
  if (step === "routing") urls.push(data.routingSourceUrl);
  if (step === "downgrade")
    urls.push(
      data.tiers.find(
        (t) => t.modelId === alloc[0].modelId && t.task === line.task,
      )?.sourceUrl,
    );
  return {
    step,
    formula: FORMULA[step],
    inputs: {
      ...configInputs(line, n.config, n.readings, n.hitRates, data),
      ...n.costs,
    },
    sourceUrls: [...new Set(urls.filter((u): u is string => !!u))],
    checkedOn: models.reduce((d, m) => (m.checkedOn > d ? m.checkedOn : d), ""),
  };
}

// `applied`: the levers actually kept on the recommended model's run.
// `ruledOut`: models meet the requirement, but none can take requests this
// long (their window or input limit).
export function reasonFor(
  line: WorkloadLine,
  r: Pick<LineResult, "recommendedModelId" | "currentCost" | "optimisedCost">,
  applied: Lever[],
  pool: string[],
  ruledOut: boolean,
  stopsBatch: boolean,
  // Keeping today's model, which is ending, would cost what this switch does.
  keepTies: boolean,
  data: EngineData,
) {
  const words = (l: Lever) =>
    l === "caching" && stopsBatch
      ? "caching in place of batch"
      : LEVER_WORDS[l];
  const today = modelOf(line.modelId, data);
  const cur = today.name;
  const share =
    r.currentCost > 0 ? (r.currentCost - r.optimisedCost) / r.currentCost : 0;
  const saved =
    applied.length > 0
      ? `with ${and(applied.map(words))}, this line costs ${percentOf(share)} less`
      : "no other lever shows a saving at the cautious prices used for changes";
  const why = today.retired
    ? "its provider has retired it"
    : `${cur} shuts down on ${today.retiresOn}`;
  if (r.recommendedModelId !== line.modelId) {
    const rec = modelOf(r.recommendedModelId, data).name;
    const tier = tierOf(r.recommendedModelId, line.task, data);
    if (!pool.includes(r.recommendedModelId))
      return `Switch from ${cur} to ${rec}, its newer version, which costs less here: we rate it ${TIER_WORDS[tier ?? "none"]} for ${TASK_WORDS[line.task]}, below the ${accepts(line.quality)} this line asks for, but have not rated ${cur} at all; ${saved}.`;
    const to = `Switch from ${cur} to ${rec}, rated ${TIER_WORDS[tier ?? "none"]} for ${TASK_WORDS[line.task]}, which meets the requirement`;
    if (!keepTies) return `${to}; ${saved}.`;
    // With nothing saved at all there is no lever to credit.
    return r.currentCost - r.optimisedCost <= tolerance(r.currentCost)
      ? `${to}; it costs the same as keeping ${cur}, but ${why}.`
      : `${to}; ${saved}. Keeping ${cur} would cost the same, but ${why}.`;
  }
  const need = `${accepts(line.quality)} for ${TASK_WORDS[line.task]}`;
  if (ruledOut)
    return `Keep ${cur}: every model rated ${need} is ruled out for requests this long by its context window or input limit; ${saved}.`;
  return pool.includes(line.modelId)
    ? `Keep ${cur}: no model rated ${need} costs less; ${saved}.`
    : `Keep ${cur}: no model rated ${need} would cost less; ${saved}.`;
}

// Why a line whose requests do not fit today's model gets no recommendation.
export function unfitReason(
  m: ModelPrice,
  over: NonNullable<ReturnType<typeof overLimit>>,
): string {
  const unit = over.inputOnly ? "input tokens" : "tokens of input plus output";
  return `No recommendation: these requests (${count(over.tokens)} ${unit}) would not fit ${m.name}'s ${over.of} of ${count(over.limit)} tokens, so this line cannot be priced.`;
}

// What the provider has announced about a model a line runs or is moved to.
export const cautions = (m: ModelPrice): string[] =>
  [
    m.retired,
    m.priceChange,
    m.retiresOn &&
      `${m.name} has a provider-published shutdown date: ${m.retiresOn}.`,
  ].filter((x): x is string => !!x);

// `paid.costlier`: the steps that raised the cost (the model switch, routing);
// `paid.by`: the later levers that absorbed it. `hasOptions`: at least one
// model meets the requirement. `ruledOut`: as for reasonFor, which then says
// why the model was kept. `recReading`: how the plan reads the recommended
// model's open points.
export function notesFor(
  line: WorkloadLine,
  r: Pick<LineResult, "recommendedModelId" | "routedModelId">,
  paid: { costlier: Lever[]; by: Lever[] },
  hasOptions: boolean,
  ruledOut: boolean,
  recReading: Reading,
  // Set when the plan prices today's batch in real time.
  realTime: { keepWith: string | undefined } | undefined,
  // Today's newer version, rated below the requirement, not chosen although its
  // best plan costs less than the chosen one.
  newer: { modelId: string; cost: number } | undefined,
  data: EngineData,
) {
  const recId = r.recommendedModelId;
  const cur = modelOf(line.modelId, data);
  const rec = modelOf(recId, data);
  const allowed = ALLOWED_TIERS[line.quality];
  const tier = tierOf(cur.id, line.task, data);
  const kept = recId === cur.id;
  const notes: string[] = [];
  // When every model is ruled out by length the reason says why the model
  // was kept, so the facts stay and the "kept because" sentence goes.
  const because = (sentence: string) => (ruledOut ? "" : sentence);
  // The requirement as a bar to be below: "the top tier".
  const bar =
    allowed.length === 1
      ? `the ${accepts(line.quality)}`
      : `the ${accepts(line.quality).replaceAll(" ", "-")} rating`;
  if (kept && (inputOnly(cur) || tier === undefined))
    notes.push(
      `We have not rated ${cur.name} for ${TASK_WORDS[line.task]}${because("; it was kept because no rated model that meets the requirement costs less")}.`,
    );
  else if (kept && tier !== undefined && !allowed.includes(tier)) {
    notes.push(
      `${cur.name} is rated ${TIER_WORDS[tier]} for ${TASK_WORDS[line.task]}, below ${bar} this line asks for.${because(` It was kept because no model that meets the requirement costs less.${hasOptions ? " The options listed for this line show the cheapest one that does." : ""}`)}`,
    );
  }
  const by = and(paid.by.map((l) => LEVER_WORDS[l]));
  if (paid.costlier.includes("downgrade"))
    notes.push(
      `${rec.name} costs more than ${cur.name} on its own, before the other levers, and pays off through ${by}.`,
    );
  if (paid.costlier.includes("routing") && r.routedModelId !== null)
    notes.push(
      `Routing the easy share to ${modelOf(r.routedModelId, data).name} costs more before the other levers, and pays off through ${by}.`,
    );
  if (newer) {
    const rating = tierOf(newer.modelId, line.task, data) ?? "none";
    notes.push(
      `${modelOf(newer.modelId, data).name}, the newer version of ${cur.name}, would cost ${formatUsd(newer.cost)} a month, but we rate it ${TIER_WORDS[rating]} for ${TASK_WORDS[line.task]}, below ${bar} this line asks for.`,
    );
  }
  if (realTime) notes.push(batchNote(rec, realTime.keepWith));
  if (line.usesBatch && line.batchableShare > 0 && rec.batchDiscount === null)
    notes.push(
      `${rec.name} has no batch API, so these requests would run in real time.`,
    );
  // Today's bill takes list where caching costs more (the lowest reading), so
  // the line only warns.
  const today = { batch: line.usesBatch, explicitCaching: line.usesCaching };
  if (
    cur.caching.kind === "explicit" &&
    line.cachedPrefixShare > 0 &&
    caches(cur, line, line.usesCaching, TODAY_READING)
  ) {
    const { inputPerM, readPerM, writePerM } = pricesFor(cur, line);
    const h = hitRate(cur, line, 1, today, TODAY_READING);
    if (h * readPerM + (1 - h) * writePerM > inputPerM)
      notes.push(
        `At this volume prompt caching on ${cur.name} may cost more than it saves. Check your cache hit rate.`,
      );
  }
  for (const m of new Set([cur, rec]))
    if (pastBand(m, line))
      notes.push(
        `${m.name} charges its long-prompt rate for prompts over ${count(m.longPrompt?.above ?? 0)} input tokens, and this line's are ${count(line.inputTokens)}, so the higher rate is used.`,
      );
  // A prefix the recommended model will not cache, read as the plan prices it.
  const on = minimumOn(rec, recReading);
  const min = count(rec.caching.minPrefixTokens ?? 0);
  if (
    line.cachedPrefixShare > 0 &&
    rec.caching.kind !== "none" &&
    on !== null &&
    !caches(rec, line, true, recReading)
  )
    notes.push(
      on === "request"
        ? `${rec.name} caches only requests of at least ${min} input tokens, and this line's are ${count(line.inputTokens)}, so no caching is counted on ${rec.name}.`
        : `${rec.name} caches only prefixes of at least ${min} tokens${rec.caching.minPrefixAssumed ? " (assumed: none is published)" : ""}, and this line's repeated prefix is ${count(Math.floor(prefixTokens(line)))}, so no caching is counted on ${rec.name}.`,
    );
  for (const m of new Set([cur, rec])) notes.push(...cautions(m));
  return notes;
}

// `cheaper`: the option ends below today's cost for the line.
export function tradeOff(
  line: WorkloadLine,
  id: string,
  data: EngineData,
  cheaper: boolean,
): string {
  if (id === line.modelId) {
    if (cheaper) return TRADE_OFF.current;
    return ending(modelOf(id, data)) ? TRADE_OFF.ending : TRADE_OFF.unchanged;
  }
  const { provider } = modelOf(id, data);
  if (provider === modelOf(line.modelId, data).provider)
    return TRADE_OFF.sameProvider;
  return provider === "open_weight"
    ? TRADE_OFF.openWeight
    : TRADE_OFF.otherProvider;
}
