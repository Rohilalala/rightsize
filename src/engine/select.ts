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

// Model IDs meeting the requirement whose limits the line's requests fit.
export function candidates(line: WorkloadLine, data: EngineData): string[] {
  return data.snapshot.models
    .filter((m) => meetsTier(m, line, data) && overLimit(m, line) === null)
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

// The provider has retired the model or published its shutdown date.
export const ending = (m: ModelPrice) => !!(m.retired || m.retiresOn);

// Lowest cost first. Ties go to the current model, then its provider, then the
// snapshot's order, which lists a provider's newer version before its older one.
// A current model that is ending loses the tie instead: moving costs nothing.
export function byCost(line: WorkloadLine, data: EngineData) {
  const current = modelOf(line.modelId, data);
  const { provider } = current;
  const own = ending(current) ? 3 : 0;
  const place = (id: string) =>
    data.snapshot.models.findIndex((m) => m.id === id);
  const rank = (id: string) =>
    id === line.modelId ? own : modelOf(id, data).provider === provider ? 1 : 2;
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

// byCost, with a higher-rated model ahead of a lower-rated one at one cost.
export function byCostThenTier(line: WorkloadLine, data: EngineData) {
  const cost = byCost(line, data);
  const tier = (id: string) => tierOf(id, line.task, data) ?? "none";
  return (
    a: Parameters<typeof cost>[0],
    b: Parameters<typeof cost>[1],
  ): number => {
    const tied =
      Math.abs(a.optimisedCost - b.optimisedCost) <=
      tolerance(Math.max(a.optimisedCost, b.optimisedCost));
    const [x, y] = [tier(a.recommendedModelId), tier(b.recommendedModelId)];
    // "A" < "B" < "C" < "none" as strings, best first.
    return tied && x !== y ? x.localeCompare(y) : cost(a, b);
  };
}
