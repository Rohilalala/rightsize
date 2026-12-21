import type { EngineData, ModelPrice, Tier } from "@/data/types";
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

// True when one request, input plus output, does not fit `m`'s context window.
export const pastWindow = (m: ModelPrice, line: WorkloadLine) =>
  line.inputTokens + line.outputTokens >
  (m.contextWindow ?? Number.POSITIVE_INFINITY);

// Model IDs meeting the requirement. Legacy and unknown-tier models never do,
// nor a model whose higher price band the line's prompts reach (the engine
// prices only base rates, so it would look cheaper than it is), nor one whose
// context window the line's requests do not fit.
export function candidates(line: WorkloadLine, data: EngineData): string[] {
  return data.snapshot.models
    .filter(
      (m) =>
        m.role !== "legacy" &&
        !pastBand(m, line) &&
        !pastWindow(m, line) &&
        ALLOWED_TIERS[line.quality].includes(
          tierOf(m.id, line.task, data) ?? "none",
        ),
    )
    .map((m) => m.id);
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
