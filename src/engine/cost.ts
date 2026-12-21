import type { EngineData, ModelPrice } from "@/data/types";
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

// The repeated prefix of one request, in tokens.
export const prefixTokens = (line: WorkloadLine) =>
  line.inputTokens * line.cachedPrefixShare;

// Whether `m` would cache at all: automatic caching always, explicit only
// when switched on.
export const cachingOn = (m: ModelPrice, explicitCaching: boolean) =>
  m.caching.kind === "automatic" ||
  (m.caching.kind === "explicit" && explicitCaching);

// Whether `m` caches this line's prefix: caching is on and the prefix is at
// least the model's minimum.
export function caches(
  m: ModelPrice,
  line: WorkloadLine,
  explicitCaching: boolean,
): boolean {
  return (
    cachingOn(m, explicitCaching) &&
    prefixTokens(line) >= (m.caching.minPrefixTokens ?? 0)
  );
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
    if (caches(m, line, opts.explicitCaching)) {
      const prefix = prefixTokens(line);
      const h = cacheHitRate(realtime, ttlSeconds ?? 0);
      // kind !== "none" guarantees readPerM and ttlSeconds
      // (src/data/snapshot.test.ts); the fallbacks only keep the types honest.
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
