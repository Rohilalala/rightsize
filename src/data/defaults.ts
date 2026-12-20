import type { TaskType } from "@/schema/workload";

// Conservative judgment values: published routing studies report a range, not
// a figure per task type. Agentic is 0 because independent router evaluations
// do not show routers beating a well-chosen single model on agentic work.
export const routingEasyShare: Record<TaskType, number> = {
  chat: 0.25,
  classification: 0.4,
  summarisation: 0.2,
  code: 0.15,
  rag: 0.25,
  agentic: 0,
};

export const routingSourceUrl = "https://arxiv.org/abs/2406.18665";

export const METERLINE_DISCOUNT = 0.2;
