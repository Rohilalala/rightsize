import type { EngineData, ModelPrice } from "@/data/types";
import type { Allocation } from "@/engine/cost";
import type { Lever, LineResult, MathStep } from "@/engine/run";
import { ALLOWED_TIERS, modelOf, tierOf } from "@/engine/select";
import type { WorkloadLine } from "@/schema/workload";

// Words and the math trail for a line. Every number here comes from run.ts.

export type Inputs = Record<string, number | string>;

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

export function mathStep(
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

export function reasonFor(
  line: WorkloadLine,
  r: Pick<LineResult, "recommendedModelId" | "currentCost" | "optimisedCost">,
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

// `paidOffBy`: the levers that absorbed a costlier model switch, if any.
export function notesFor(
  line: WorkloadLine,
  recId: string,
  paidOffBy: Lever[],
  data: EngineData,
) {
  const cur = modelOf(line.modelId, data);
  const rec = modelOf(recId, data);
  const allowed = ALLOWED_TIERS[line.quality];
  const tier = tierOf(cur.id, line.task, data);
  const notes: string[] = [];
  if (recId === cur.id && tier !== undefined && !allowed.includes(tier)) {
    const rated = tier === "none" ? "not recommended" : `tier ${tier}`;
    notes.push(
      `${cur.name} is rated ${rated} for ${line.task} tasks, below the tier ${allowed.join(" or ")} this line asks for, and was kept.`,
    );
  }
  if (paidOffBy.length > 0) {
    const levers = new Intl.ListFormat("en").format(paidOffBy);
    notes.push(
      `${rec.name} costs more than ${cur.name} on its own, before the other levers, and pays off through ${levers}.`,
    );
  }
  if (line.inputTokens > LONG_PROMPT)
    notes.push(
      "Prompts are over 100,000 tokens: some providers charge more for long prompts, and this estimate uses base rates, so it may be low.",
    );
  for (const m of new Set([cur, rec])) {
    if (m.retiresOn)
      notes.push(
        `${m.name} has a provider-published shutdown date: ${m.retiresOn}.`,
      );
    if (m.note) notes.push(m.note);
  }
  return notes;
}

export function tradeOff(
  line: WorkloadLine,
  id: string,
  data: EngineData,
): string {
  if (id === line.modelId) return TRADE_OFF.current;
  const { provider } = modelOf(id, data);
  if (provider === modelOf(line.modelId, data).provider)
    return TRADE_OFF.sameProvider;
  return provider === "open_weight"
    ? TRADE_OFF.openWeight
    : TRADE_OFF.otherProvider;
}
