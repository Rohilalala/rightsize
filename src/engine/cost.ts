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

// Which side of a comparison a cost is for. Where a provider leaves a value
// open, today's setup takes the reading that makes today's bill lowest and
// every alternative a cautious one, not a worst case: an open value never
// makes today's bill look higher, but an alternative can still cost more
// than shown (design point 23 lists where).
export type Stance = "today" | "alternative";

// What `m`'s cache minimum is measured on under `stance`, or null when none
// applies. A minimum nobody publishes binds only an alternative; one worded
// both ways is read per request for today and per prefix otherwise.
export function minimumOn(
  m: ModelPrice,
  stance: Stance,
): "prefix" | "request" | null {
  const { minPrefixAssumed, minPrefixOf } = m.caching;
  if (minPrefixAssumed && stance === "today") return null;
  const perRequest =
    minPrefixOf === "request" ||
    (minPrefixOf === "unclear" && stance === "today");
  return perRequest ? "request" : "prefix";
}

// Whether `m` caches this line's prefix: caching is on and the minimum, as
// `stance` reads it, is met.
export function caches(
  m: ModelPrice,
  line: WorkloadLine,
  explicitCaching: boolean,
  stance: Stance,
): boolean {
  if (!cachingOn(m, explicitCaching)) return false;
  const on = minimumOn(m, stance);
  if (on === null) return true;
  const measured = on === "request" ? line.inputTokens : prefixTokens(line);
  return measured >= (m.caching.minPrefixTokens ?? 0);
}

const batchedShare = (m: ModelPrice, line: WorkloadLine, opts: CostOptions) =>
  opts.batch && m.batchDiscount !== null ? line.batchableShare : 0;

// Whether the line's prompts are in `m`'s higher price band.
export const pastBand = (m: ModelPrice, line: WorkloadLine) =>
  line.inputTokens > (m.longPrompt?.above ?? Number.POSITIVE_INFINITY);

// The prices per 1M tokens a request of the line is billed at: past the band
// threshold the whole request pays the band. Rounded, so the math trail shows
// $1.80, not $1.7999999999999998.
export function pricesFor(m: ModelPrice, line: WorkloadLine) {
  const band = pastBand(m, line) ? m.longPrompt : undefined;
  const times = (price: number, x = 1) => Number((price * x).toFixed(6));
  const { readPerM, writePerM } = m.caching;
  return {
    inputPerM: times(m.inputPerM, band?.inputX),
    outputPerM: times(m.outputPerM, band?.outputX),
    readPerM: times(readPerM ?? m.inputPerM, band?.inputX),
    writePerM: times(writePerM ?? m.inputPerM, band?.inputX),
  };
}

// What today's bill pays on average against the peak prices, for traffic spread
// evenly over the week: DeepSeek's off-peak hours. 1 for everyone else, and for
// a change, which is priced at the peak (Chinese public holidays, also
// off-peak, are not counted either way).
export function offPeakFactor(m: ModelPrice, stance: Stance): number {
  const o = m.offPeak;
  return o && stance === "today"
    ? 1 - (o.hours / o.ofHours) * (1 - o.priceX)
    : 1;
}

// Batched requests get cache prices only on today's setup, and only where
// the provider does not say the two discounts are separate.
const cachesBatched = (m: ModelPrice, stance: Stance) =>
  stance === "today" &&
  m.caching.withBatch !== undefined &&
  m.caching.withBatch !== "separate";

// Requests a month that keep `m`'s cache warm: its share's real-time ones, and
// today its batched ones too where they get cache prices.
export function sharingRequests(
  m: ModelPrice,
  line: WorkloadLine,
  share: number,
  opts: CostOptions,
  stance: Stance,
): number {
  const b = cachesBatched(m, stance) ? 0 : batchedShare(m, line, opts);
  return line.requestsPerMonth * share * (1 - b);
}

// Hit rate `m`'s cache sees for its share of the line. Today, an unpublished
// lifetime counts every request as a hit.
export function hitRate(
  m: ModelPrice,
  line: WorkloadLine,
  share: number,
  opts: CostOptions,
  stance: Stance,
): number {
  if (stance === "today" && m.caching.ttlAssumed) return 1;
  const cached = sharingRequests(m, line, share, opts, stance);
  return cacheHitRate(cached, m.caching.ttlSeconds ?? 0);
}

// Monthly USD for one line split across models. The only pricing math.
export function costOf(
  line: WorkloadLine,
  alloc: Allocation[],
  opts: CostOptions,
  data: EngineData,
  stance: Stance,
): number {
  const { inputTokens, outputTokens } = line;
  let total = 0;
  for (const { modelId, share } of alloc) {
    const m = data.snapshot.models.find((model) => model.id === modelId);
    if (!m) throw new Error(`Unknown model ID: ${modelId}`);

    const requests = line.requestsPerMonth * share;
    const b = batchedShare(m, line, opts);
    const { inputPerM, outputPerM, readPerM, writePerM } = pricesFor(m, line);
    const list = (inputTokens * inputPerM + outputTokens * outputPerM) / 1e6;
    const { kind } = m.caching;
    let perRequest = list;
    let readCost = 0; // the cache-hit part of perRequest
    if (caches(m, line, opts.explicitCaching, stance)) {
      const prefix = prefixTokens(line);
      const h = hitRate(m, line, share, opts, stance);
      const prefixPerM = h * readPerM + (1 - h) * writePerM;
      const cached =
        ((inputTokens - prefix) * inputPerM +
          prefix * prefixPerM +
          outputTokens * outputPerM) /
        1e6;
      // Automatic caching happens anyway; explicit is skipped if it costs more.
      perRequest = kind === "automatic" ? cached : Math.min(cached, list);
      if (perRequest === cached) readCost = (prefix * h * readPerM) / 1e6;
    }
    // Batched requests pay list less the batch discount, or today, where the
    // provider allows it, the cached price less it if lower. Where the cached
    // price is the same in batch, the discount is not taken off the hits.
    const off = m.batchDiscount ?? 0;
    const kept = m.caching.withBatch === "cache_full_price" ? readCost : 0;
    const batchedPer = cachesBatched(m, stance)
      ? Math.min(perRequest * (1 - off) + kept * off, list * (1 - off))
      : list * (1 - off);
    total +=
      offPeakFactor(m, stance) *
      (requests * b * batchedPer + requests * (1 - b) * perRequest);
  }
  return total;
}
