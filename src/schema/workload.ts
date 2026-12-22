import { z } from "zod";
import { LEAD_LIMITS } from "./leadLimits";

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

// A workload needs at least one request with at least one token in: nothing at
// all would be graded as already efficient.
const requestsPerMonth = z.int().min(1).max(LIMITS.requestsPerMonth);
const inputTokens = z.int().min(1).max(LIMITS.inputTokens);
const share = z.number().min(0).max(1);
// No U+0000–U+001F or U+007F: Postgres text and jsonb cannot store U+0000.
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching them is the point
const noControl = /^[^\u0000-\u001F\u007F]*$/;
// False when `s` has a lone surrogate, which is not valid Unicode and which
// the database would reject. A loop, because String.prototype.isWellFormed
// is missing in browsers before 2023 and this schema also runs in the form.
export function isWellFormedText(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xdc00 && c <= 0xdfff) return false; // low with no high before it
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(i + 1); // NaN past the end
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      i++; // skip the low half of the pair
    }
  }
  return true;
}

export const lineSchema = z.object({
  id: z.string().min(1).max(64).regex(noControl).refine(isWellFormedText), // line IDs are 32–36 characters
  label: z.string().max(LIMITS.label).regex(noControl).refine(isWellFormedText),
  modelId: z.string().min(1),
  requestsPerMonth,
  inputTokens,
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

// The same line with a zero allowed, for what may hold one: a report stored
// before the minimum, and the draft below.
const zeroAllowed = lineSchema.extend({
  requestsPerMonth: z.int().min(0).max(LIMITS.requestsPerMonth),
  inputTokens: z.int().min(0).max(LIMITS.inputTokens),
});
export const storedWorkloadSchema = z.object({
  lines: z.array(zeroAllowed).min(1).max(LIMITS.lines),
});

// What the form holds before it is valid: unknown model or volume is null,
// a zero may be on its way to 10, and `inferred` lists the fields the user
// did not state.
const draftLineSchema = zeroAllowed.extend({
  modelId: z.string().min(1).nullable(),
  requestsPerMonth: zeroAllowed.shape.requestsPerMonth.nullable(),
  inferred: z.array(lineSchema.keyof()),
});
export type DraftLine = z.infer<typeof draftLineSchema>;

export const draftWorkloadSchema = z.object({
  lines: z.array(draftLineSchema).min(1).max(LIMITS.lines),
});
export type DraftWorkload = z.infer<typeof draftWorkloadSchema>;

export const leadSchema = z.object({
  email: z.email().max(LEAD_LIMITS.email),
  company: z
    .string()
    .max(LEAD_LIMITS.company)
    .regex(noControl)
    .refine(isWellFormedText)
    .optional(),
  role: z
    .string()
    .max(LEAD_LIMITS.role)
    .regex(noControl)
    .refine(isWellFormedText)
    .optional(),
  spendBand: z.enum(["<1k", "1k-10k", "10k-50k", "50k+"]).optional(),
  kind: z.enum(["save_report", "price_alert"]),
  wantsCall: z.boolean(),
  reportId: z.string().min(1),
  website: z.literal(""), // honeypot: a person never fills this hidden field
});
export type Lead = z.infer<typeof leadSchema>;
