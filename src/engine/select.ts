import {
  type EngineData,
  inputOnly,
  type ModelPrice,
  type Tier,
} from "@/data/types";
import { familyOf, version } from "@/schema/family";
import { overLimit } from "@/schema/fit";
import type { QualityReq, TaskType, WorkloadLine } from "@/schema/workload";

export const ALLOWED_TIERS: Record<QualityReq, Tier[]> = {
  frontier: ["A"],
  good_enough: ["A", "B"],
  cheapest: ["A", "B", "C"],
};

// Costs closer than this count as equal (relative, so large lines tie too).
export const tolerance = (cost: number) => 1e-9 * Math.max(1, Math.abs(cost));

export function modelOf(id: string, data: EngineData): ModelPrice {
  const m = data.snapshot.models.find((model) => model.id === id);
  if (!m) throw new Error(`Unknown model ID: ${id}`);
  return m;
}

// The model's tier for a task; undefined when there is no entry (unknown).
export function tierOf(
  modelId: string,
  task: TaskType,
  data: EngineData,
): Tier | undefined {
  return data.tiers.find((t) => t.modelId === modelId && t.task === task)?.tier;
}

// True when the line's prompts are in a higher price band than `m`'s base rate.
export const pastBand = (m: ModelPrice, line: WorkloadLine) =>
  line.inputTokens > (m.longPromptAbove ?? Number.POSITIVE_INFINITY);

// The limit one request of the line exceeds on a model, or null when it
// fits. The rule lives in schema/fit.ts, shared with the form's field error.
export { overLimit };

// A current model rated for the requirement. Legacy and unknown-tier models
// never are.
export const meetsTier = (
  m: ModelPrice,
  line: WorkloadLine,
  data: EngineData,
) =>
  !inputOnly(m) &&
  ALLOWED_TIERS[line.quality].includes(tierOf(m.id, line.task, data) ?? "none");

// Whether a model can take the line at the prices the engine knows: not past
// its higher price band (only base rates are priced, so it would look cheaper
// than it is) and within its limits.
export const takes = (m: ModelPrice, line: WorkloadLine) =>
  !pastBand(m, line) && overLimit(m, line) === null;

// Model IDs meeting the requirement that can take the line.
export function candidates(line: WorkloadLine, data: EngineData): string[] {
  return data.snapshot.models
    .filter((m) => meetsTier(m, line, data) && takes(m, line))
    .map((m) => m.id);
}

// Whether `id` is the newer version of the model a line runs today ("Claude
// Opus 4.8" → "Claude Opus 5.6"): the same family, a rated model, at list
// prices no higher. Only for a model we have not rated: a rated one is
// compared by its tiers.
export function newerVersion(
  id: string,
  line: WorkloadLine,
  data: EngineData,
): boolean {
  const cur = modelOf(line.modelId, data);
  const m = modelOf(id, data);
  return (
    inputOnly(cur) &&
    !inputOnly(m) &&
    m.provider === cur.provider &&
    familyOf(m.name) === familyOf(cur.name) &&
    version(m.name) > version(cur.name) &&
    m.inputPerM <= cur.inputPerM &&
    m.outputPerM <= cur.outputPerM
  );
}

// Lowest cost first. Ties go to the current model, then its provider, then the
// snapshot's order, which lists a provider's newer version before its older one.
export function byCost(line: WorkloadLine, data: EngineData) {
  const provider = modelOf(line.modelId, data).provider;
  const place = (id: string) =>
    data.snapshot.models.findIndex((m) => m.id === id);
  const rank = (id: string) =>
    id === line.modelId ? 0 : modelOf(id, data).provider === provider ? 1 : 2;
  return (
    a: { recommendedModelId: string; optimisedCost: number },
    b: { recommendedModelId: string; optimisedCost: number },
  ) => {
    const [x, y] = [a.recommendedModelId, b.recommendedModelId];
    const gap = a.optimisedCost - b.optimisedCost;
    if (Math.abs(gap) > tolerance(Math.max(a.optimisedCost, b.optimisedCost)))
      return gap;
    return rank(x) - rank(y) || place(x) - place(y);
  };
}
