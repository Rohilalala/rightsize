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

export type Length = "short" | "medium" | "long";

// Starting points shown to the user as "default, please check", not measurements.
export const TOKEN_DEFAULTS: Record<
  TaskType,
  { input: Record<Length, number>; output: Record<Length, number> }
> = {
  chat: {
    input: { short: 500, medium: 1_500, long: 4_000 },
    output: { short: 150, medium: 400, long: 1_000 },
  },
  classification: {
    input: { short: 300, medium: 800, long: 2_500 },
    output: { short: 20, medium: 50, long: 150 },
  },
  summarisation: {
    input: { short: 1_500, medium: 5_000, long: 15_000 },
    output: { short: 150, medium: 400, long: 1_000 },
  },
  code: {
    input: { short: 1_000, medium: 4_000, long: 12_000 },
    output: { short: 300, medium: 1_000, long: 3_000 },
  },
  rag: {
    input: { short: 1_500, medium: 4_000, long: 10_000 },
    output: { short: 150, medium: 400, long: 800 },
  },
  agentic: {
    input: { short: 3_000, medium: 10_000, long: 30_000 },
    output: { short: 400, medium: 1_200, long: 3_000 },
  },
};
