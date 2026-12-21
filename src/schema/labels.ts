import type { Tier } from "@/data/types";
import type { QualityReq, TaskType } from "@/schema/workload";

// Words a visitor reads, shared by the engine's sentences and the UI. Tier
// letters never reach the page: the report's grade already uses letters.

// Inside a sentence: "rated adequate for classification or extraction".
export const TASK_WORDS: Record<TaskType, string> = {
  chat: "chat",
  classification: "classification or extraction",
  summarisation: "summarisation",
  code: "code generation",
  rag: "RAG or Q&A",
  agentic: "agentic or multi-step",
};
export const TIER_WORDS: Record<Tier, string> = {
  A: "top tier",
  B: "strong",
  C: "adequate",
  none: "not recommended",
};

const capitalised = <K extends string>(words: Record<K, string>) =>
  Object.fromEntries(
    Object.entries<string>(words).map(([k, w]) => [
      k,
      w.charAt(0).toUpperCase() + w.slice(1),
    ]),
  ) as Record<K, string>;

// As a label: "Classification or extraction", "Top tier".
export const TASK_LABELS = capitalised(TASK_WORDS);
export const TIER_LABELS = capitalised(TIER_WORDS);

// [label, what it allows]
export const QUALITY_TEXT: Record<QualityReq, [string, string]> = {
  frontier: ["Must stay frontier", "Only top-rated models"],
  good_enough: ["Good enough is fine", "Top-rated or strong models"],
  cheapest: ["Cheapest that works", "Anything rated adequate or better"],
};
