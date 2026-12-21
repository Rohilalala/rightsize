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

export const LIMITS = {
  requestsPerMonth: 10_000_000_000,
  inputTokens: 2_000_000,
  outputTokens: 200_000,
  lines: 10,
  label: 60,
} as const;

const requestsPerMonth = z.int().min(0).max(LIMITS.requestsPerMonth);
const share = z.number().min(0).max(1);
// No U+0000–U+001F or U+007F: Postgres text and jsonb cannot store U+0000.
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching them is the point
const noControl = /^[^\u0000-\u001F\u007F]*$/;
// No lone surrogate: not valid Unicode, so the database would reject it.
const wellFormed = (s: string) => s.isWellFormed();

export const lineSchema = z.object({
  id: z.string().min(1).max(64).regex(noControl).refine(wellFormed), // line IDs are 32–36 characters
  label: z.string().max(LIMITS.label).regex(noControl).refine(wellFormed),
  modelId: z.string().min(1),
  requestsPerMonth,
  inputTokens: z.int().min(0).max(LIMITS.inputTokens),
  outputTokens: z.int().min(0).max(LIMITS.outputTokens),
  task: z.enum(TASKS),
  quality: z.enum(QUALITIES),
  cachedPrefixShare: share,
  batchableShare: share,
  usesCaching: z.boolean(),
  usesBatch: z.boolean(),
});
export type WorkloadLine = z.infer<typeof lineSchema>;

export const workloadSchema = z.object({
  lines: z.array(lineSchema).min(1).max(LIMITS.lines),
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
  lines: z.array(draftLineSchema).min(1).max(LIMITS.lines),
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
