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

// Where a provider leaves a value open, it can be read the cheap way or the
// cautious way, and there are four such values, each read on its own. true:
// the cheap way. Today's bill reads all four cheap, so an open value never
// makes it look higher; a change reads all four cautiously, which is not a
// worst case (design point 23 lists where it can still cost more than shown).
// The recommended model shares a cheap reading with today's model point by
// point (readingOf in run.ts).
export interface Reading {
  lifetime: boolean; // an unpublished cache lifetime: every request a hit
  minimum: boolean; // a minimum not published, or worded two ways
  batch: boolean; // cache prices on batched requests, unless "separate"
  offPeak: boolean; // off-peak hours averaged into every price
}
export const TODAY: Reading = {
  lifetime: true,
  minimum: true,
  batch: true,
  offPeak: true,
};
export const CHANGE: Reading = {
  lifetime: false,
  minimum: false,
  batch: false,
  offPeak: false,
};

// What `m`'s cache minimum is measured on under `reading`, or null when none
// applies. A minimum nobody publishes binds only a cautious reading; one
// worded both ways is read per request the cheap way and per prefix otherwise.
export function minimumOn(
  m: ModelPrice,
  reading: Reading,
): "prefix" | "request" | null {
  const { minPrefixAssumed, minPrefixOf } = m.caching;
  if (minPrefixAssumed && reading.minimum) return null;
  const perRequest =
    minPrefixOf === "request" || (minPrefixOf === "unclear" && reading.minimum);
  return perRequest ? "request" : "prefix";
}

// Whether `m` caches this line's prefix: caching is on and the minimum, as
// `reading` reads it, is met.
export function caches(
  m: ModelPrice,
  line: WorkloadLine,
  explicitCaching: boolean,
  reading: Reading,
): boolean {
  if (!cachingOn(m, explicitCaching)) return false;
  const on = minimumOn(m, reading);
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

// What the cheap reading pays on average against the peak prices, for traffic spread
// evenly over the week: DeepSeek's off-peak hours. 1 for everyone else, and for
// a cautious reading, which pays the peak (Chinese public holidays, also
// off-peak, are not counted either way).
export function offPeakFactor(m: ModelPrice, reading: Reading): number {
  const o = m.offPeak;
  return o && reading.offPeak ? 1 - (o.hours / o.ofHours) * (1 - o.priceX) : 1;
}

// Batched requests get cache prices only on a cheap reading, and only where
// the provider does not say the two discounts are separate.
const cachesBatched = (m: ModelPrice, reading: Reading) =>
  reading.batch &&
  m.caching.withBatch !== undefined &&
  m.caching.withBatch !== "separate";

// Requests a month that keep `m`'s cache warm: its share's real-time ones, and
// today its batched ones too where they get cache prices.
export function sharingRequests(
  m: ModelPrice,
  line: WorkloadLine,
  share: number,
  opts: CostOptions,
  reading: Reading,
): number {
  const b = cachesBatched(m, reading) ? 0 : batchedShare(m, line, opts);
  return line.requestsPerMonth * share * (1 - b);
}

// Hit rate `m`'s cache sees for its share of the line. Read the cheap way, an
// unpublished lifetime counts every request as a hit.
export function hitRate(
  m: ModelPrice,
  line: WorkloadLine,
  share: number,
  opts: CostOptions,
  reading: Reading,
): number {
  if (reading.lifetime && m.caching.ttlAssumed) return 1;
  const cached = sharingRequests(m, line, share, opts, reading);
  return cacheHitRate(cached, m.caching.ttlSeconds ?? 0);
}

// Monthly USD for one line split across models. The only pricing math.
export function costOf(
  line: WorkloadLine,
  alloc: Allocation[],
  opts: CostOptions,
  data: EngineData,
  reading: Reading,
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
    if (caches(m, line, opts.explicitCaching, reading)) {
      const prefix = prefixTokens(line);
      const h = hitRate(m, line, share, opts, reading);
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
    const batchedPer = cachesBatched(m, reading)
      ? Math.min(perRequest * (1 - off) + kept * off, list * (1 - off))
      : list * (1 - off);
    total +=
      offPeakFactor(m, reading) *
      (requests * b * batchedPer + requests * (1 - b) * perRequest);
  }
  return total;
}
