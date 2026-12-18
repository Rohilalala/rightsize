import { z } from "zod";

export const TASKS = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;
export const QUALITIES = ["frontier", "good_enough", "cheapest"] as const;
export type TaskType = (typeof TASKS)[number];
export type QualityReq = (typeof QUALITIES)[number];

const requestsPerMonth = z.int().min(0).max(10_000_000_000);
const share = z.number().min(0).max(1);

export const lineSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(60),
  modelId: z.string().min(1),
  requestsPerMonth,
  inputTokens: z.int().min(0).max(2_000_000),
  outputTokens: z.int().min(0).max(200_000),
  task: z.enum(TASKS),
  quality: z.enum(QUALITIES),
  cachedPrefixShare: share,
  batchableShare: share,
  usesCaching: z.boolean(),
  usesBatch: z.boolean(),
});
export type WorkloadLine = z.infer<typeof lineSchema>;

export const workloadSchema = z.object({
  lines: z.array(lineSchema).min(1).max(10),
});
export type Workload = z.infer<typeof workloadSchema>;

// What the form holds before it is valid: unknown model or volume is null,
// and `inferred` lists the fields the user did not state.
const draftLineSchema = lineSchema.extend({
  modelId: z.string().min(1).nullable(),
  requestsPerMonth: requestsPerMonth.nullable(),
  inferred: z.array(lineSchema.keyof()),
});
export type DraftLine = z.infer<typeof draftLineSchema>;

export const draftWorkloadSchema = z.object({
  lines: z.array(draftLineSchema).min(1).max(10),
});
export type DraftWorkload = z.infer<typeof draftWorkloadSchema>;

export const leadSchema = z.object({
  email: z.email().max(254),
  company: z.string().max(120).optional(),
  role: z.string().max(120).optional(),
  spendBand: z.enum(["<1k", "1k-10k", "10k-50k", "50k+"]).optional(),
  kind: z.enum(["save_report", "price_alert"]),
  wantsCall: z.boolean(),
  reportId: z.string().min(1),
  website: z.literal(""), // honeypot: a person never fills this hidden field
});
export type Lead = z.infer<typeof leadSchema>;
