import type { EngineData } from "@/data/types";
import type { WorkloadLine } from "@/schema/workload";

export const SECONDS_PER_MONTH = 2_592_000; // 30 days

export interface Allocation {
  modelId: string;
  share: number; // shares sum to 1
}

export interface CostOptions {
  batch: boolean;
  explicitCaching: boolean;
}

// Chance the prefix is still cached when a request arrives.
// ponytail: assumes evenly spread traffic sharing one prefix; bursty traffic
// hits more, many distinct prefixes hit less. Use a measured rate if one exists.
export function cacheHitRate(
  requestsPerMonth: number,
  ttlSeconds: number,
): number {
  return 1 - Math.exp(-(requestsPerMonth / SECONDS_PER_MONTH) * ttlSeconds);
}

// Monthly USD for one line split across models. The only pricing math.
export function costOf(
  line: WorkloadLine,
  alloc: Allocation[],
  opts: CostOptions,
  data: EngineData,
): number {
  const { inputTokens, outputTokens } = line;
  let total = 0;
  for (const { modelId, share } of alloc) {
    const m = data.snapshot.models.find((model) => model.id === modelId);
    if (!m) throw new Error(`Unknown model ID: ${modelId}`);

    const requests = line.requestsPerMonth * share;
    const b = opts.batch && m.batchDiscount !== null ? line.batchableShare : 0;
    const list =
      (inputTokens * m.inputPerM + outputTokens * m.outputPerM) / 1e6;
    const batched = requests * b * list * (1 - (m.batchDiscount ?? 0));

    // Caching applies only to the requests that are not batched.
    const realtime = requests * (1 - b);
    const { kind, readPerM, writePerM, ttlSeconds } = m.caching;
    let perRequest = list;
    if (kind === "automatic" || (kind === "explicit" && opts.explicitCaching)) {
      const prefix = inputTokens * line.cachedPrefixShare;
      const h = cacheHitRate(realtime, ttlSeconds ?? 0);
      // Assumes kind !== "none" implies readPerM and ttlSeconds are set (the
      // src/data tests are to enforce it); if not, these fallbacks give no saving.
      const prefixPerM =
        h * (readPerM ?? m.inputPerM) + (1 - h) * (writePerM ?? m.inputPerM);
      const cached =
        ((inputTokens - prefix) * m.inputPerM +
          prefix * prefixPerM +
          outputTokens * m.outputPerM) /
        1e6;
      // Automatic caching happens anyway; explicit is skipped if it costs more.
      perRequest = kind === "automatic" ? cached : Math.min(cached, list);
    }
    total += batched + realtime * perRequest;
  }
  return total;
}
