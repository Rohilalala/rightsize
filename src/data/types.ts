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
  };
  batchDiscount: number | null; // 0.5 = half price; null = none
  batchSourceUrl?: string;
  sourceUrl: string;
  checkedOn: string;
  retiresOn?: string; // YYYY-MM-DD, the provider's published shutdown date
  note?: string; // one sentence: any judgment or caveat behind this entry
  contextWindow?: number;
  contextSourceUrl?: string;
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
