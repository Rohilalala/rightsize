import type { EngineData, ModelPrice, Tier } from "@/data/types";
import { type CostOptions, costOf } from "@/engine/cost";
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

// Model IDs meeting the requirement. Legacy and unknown-tier models never do.
export function candidates(line: WorkloadLine, data: EngineData): string[] {
  return data.snapshot.models
    .filter(
      (m) =>
        m.role !== "legacy" &&
        ALLOWED_TIERS[line.quality].includes(
          tierOf(m.id, line.task, data) ?? "none",
        ),
    )
    .map((m) => m.id);
}

// Cheapest tier-C-or-better model for the task, each priced alone at `opts`.
// ponytail: picked greedily at today's batch and caching flags, not after the
// later levers; a model that is only cheapest once batched is not considered.
// Searching (routed model × flags) jointly would close that gap.
export function routedModel(
  line: WorkloadLine,
  opts: CostOptions,
  data: EngineData,
): string | null {
  const priced = candidates({ ...line, quality: "cheapest" }, data).map(
    (id) => ({
      id,
      cost: costOf(line, [{ modelId: id, share: 1 }], opts, data),
    }),
  );
  priced.sort((a, b) => a.cost - b.cost || (a.id < b.id ? -1 : 1));
  return priced[0]?.id ?? null;
}

// Lowest cost first. Ties go to the current model, then its provider, then ID.
export function byCost(line: WorkloadLine, data: EngineData) {
  const provider = modelOf(line.modelId, data).provider;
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
    return rank(x) - rank(y) || (x < y ? -1 : x > y ? 1 : 0);
  };
}
