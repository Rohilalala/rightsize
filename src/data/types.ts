import type { TaskType } from "@/schema/workload";

export type Provider =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "open_weight";
export type Tier = "A" | "B" | "C" | "none";

export interface ModelPrice {
  id: string;
  provider: Provider;
  name: string;
  host?: string; // host for open_weight
  // `legacy` (the provider has a newer version) and `other` (current, but we
  // have not rated it) can be entered as today's model, never recommended.
  role: "flagship" | "mid" | "small" | "legacy" | "other";
  inputPerM: number; // USD per 1M tokens
  outputPerM: number; // USD per 1M tokens
  caching: {
    kind: "automatic" | "explicit" | "none";
    readPerM?: number;
    writePerM?: number;
    ttlSeconds?: number;
    sourceUrl?: string;
    // Shortest prefix, in tokens, the provider caches; a shorter one is billed
    // at list. Set whenever kind is not "none".
    minPrefixTokens?: number;
    minPrefixSourceUrl?: string;
    minPrefixAssumed?: boolean; // true: none published, so 1,024 is assumed
    // What a published minimum is measured on, as the provider words it:
    // the cached prefix, the whole request's input, or wording that allows
    // either. Set whenever minPrefixTokens is published.
    minPrefixOf?: "prefix" | "request" | "unclear";
    ttlAssumed?: boolean; // true: no fixed lifetime is published
    // Whether cache prices also apply to batched requests, as the provider
    // documents it. Set whenever the model has both caching and batch.
    // "cache_full_price": they do, at the same cached price as outside batch,
    // so the cached part is not discounted again.
    withBatch?: "combines" | "cache_full_price" | "unstated" | "separate";
    withBatchSourceUrl?: string;
  };
  // Cheaper hours: `hours` of every `ofHours` cost `priceX` of the prices
  // above, which are the peak ones.
  offPeak?: {
    hours: number;
    ofHours: number;
    priceX: number;
    sourceUrl: string;
    checkedOn: string;
  };
  batchDiscount: number | null; // 0.5 = half price; null = none
  batchSourceUrl?: string;
  sourceUrl: string;
  checkedOn: string;
  retiresOn?: string; // YYYY-MM-DD, the provider's published shutdown date
  note?: string; // one sentence: any judgment or caveat behind this entry
  // The provider has retired the model: one sentence naming it and saying what
  // happens to requests. A line caution, not a pricing note.
  retired?: string;
  priceChange?: string; // a published future price change, one sentence
  // The higher price band: a request with more than `above` input tokens pays
  // it whole. `inputX` multiplies input, cached-read and cache-write prices,
  // `outputX` the output price.
  longPrompt?: {
    above: number;
    inputX: number;
    outputX: number;
    sourceUrl: string;
    checkedOn: string;
  };
  contextWindow?: number; // tokens, as the provider's model page states it
  contextSourceUrl?: string;
  contextIsInputLimit?: boolean; // true: the page gives it as an input limit
  contextPublishedAs?: string; // the page's rounded figure, e.g. "1M tokens"
  maxInputTokens?: number; // a published input cap below the window
  maxInputSourceUrl?: string;
  limitsCheckedOn?: string; // YYYY-MM-DD: when the fields above were read
}

export interface PriceSnapshot {
  id: string;
  models: ModelPrice[];
}

export interface TierEntry {
  modelId: string;
  task: TaskType;
  tier: Tier;
  sourceUrl: string;
  judgment: boolean;
  note?: string;
}

export interface EngineData {
  snapshot: PriceSnapshot;
  tiers: TierEntry[];
  routingEasyShare: Record<TaskType, number>;
  routingSourceUrl: string;
  meterlineDiscount: number;
}

// Can be entered as what someone runs today, but is never recommended.
export const inputOnly = (m: Pick<ModelPrice, "role">): boolean =>
  m.role === "legacy" || m.role === "other";
