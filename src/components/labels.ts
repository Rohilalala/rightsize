import type { QualityReq, TaskType } from "@/schema/workload";

// Display wording shared by the form and the report.

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification or extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG or Q&A",
  agentic: "Agentic or multi-step",
};

// [label, what it allows]
export const QUALITY_TEXT: Record<QualityReq, [string, string]> = {
  frontier: ["Must stay frontier", "Only top-rated models"],
  good_enough: ["Good enough is fine", "Top-rated or strong models"],
  cheapest: ["Cheapest that works", "Anything rated adequate or better"],
};
