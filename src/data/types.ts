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
  role: "flagship" | "mid" | "small" | "legacy"; // legacy = input-only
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
  };
  batchDiscount: number | null; // 0.5 = half price; null = none
  batchSourceUrl?: string;
  sourceUrl: string;
  checkedOn: string;
  retiresOn?: string; // YYYY-MM-DD, the provider's published shutdown date
  note?: string; // one sentence: any judgment or caveat behind this entry
  // Input tokens per request above which a higher price band applies. The
  // band is not priced: a longer line is never moved to this model.
  longPromptAbove?: number;
  longPromptSourceUrl?: string;
  contextWindow?: number; // tokens, as the provider's model page states it
  contextSourceUrl?: string;
  limitsCheckedOn?: string; // YYYY-MM-DD: when the five fields above were read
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
