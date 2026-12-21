import { z } from "zod";
import type { EngineResult } from "@/engine";

// A stored EngineResult, checked before the report page trusts it. Every key
// named here is required; unknown keys are kept (looseObject), so a newer
// engine that adds a field does not turn old URLs into 404s.
// z.number() already rejects NaN and ±Infinity.
const num = z.number();
const levers = z.looseObject({
  downgrade: num,
  routing: num,
  caching: num,
  batch: num,
});
const mathStep = z.looseObject({
  step: z.enum([
    "baseline",
    "downgrade",
    "routing",
    "caching",
    "batch",
    "meterline",
  ]),
  formula: z.string(),
  inputs: z.record(z.string(), z.union([num, z.string()])),
  sourceUrls: z.array(z.string()),
  checkedOn: z.string(),
});
const option = z.looseObject({
  modelId: z.string(),
  monthlyCost: num,
  tier: z.enum(["A", "B", "C", "none"]),
  tradeOff: z.string(),
});
const line = z.looseObject({
  lineId: z.string(),
  currentModelId: z.string(),
  recommendedModelId: z.string(),
  routedModelId: z.string().nullable(),
  routedShare: num,
  currentCost: num,
  optimisedCost: num,
  meterlineSaving: num,
  savings: levers,
  costEntering: levers,
  reason: z.string(),
  notes: z.array(z.string()),
  options: z.array(option),
  math: z.array(mathStep),
  // Added after engine v1: rows saved before it have none and parse as [].
  // A new field always gets a default, or old report URLs would 404.
  priceNotes: z.array(z.string()).default([]),
});

// `satisfies` checks the parsed OUTPUT against the engine's type, so the build
// fails if they drift apart; defaults make old rows fit a newer type.
export const resultSchema = z.looseObject({
  snapshotId: z.string(),
  engineVersion: z.string(),
  lines: z.array(line),
  totals: z.looseObject({
    current: num,
    optimised: num,
    monthlySavings: num,
    annualSavings: num,
    meterlineSaving: num,
    savings: levers,
  }),
  grade: z.looseObject({
    score: num,
    letter: z.enum(["A", "B", "C", "D", "F"]),
    gauges: levers,
  }),
  flags: z.looseObject({
    efficient: z.boolean(),
    meterlineProminent: z.boolean(),
  }),
}) satisfies z.ZodType<EngineResult>;
