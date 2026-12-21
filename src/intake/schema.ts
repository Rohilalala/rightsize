import { z } from "zod";
import { LIMITS, QUALITIES, TASKS } from "@/schema/workload";

// The model's reading of a description. Every null means "the text did not say";
// normalize.ts fills those gaps and marks them, so the model never has to invent a number.
const count = (max: number) => z.int().min(0).max(max).nullable();
const length = z.enum(["short", "medium", "long"]).nullable();
// Generous on purpose: normalize cuts labels to LIMITS.label, so one long name
// never rejects an otherwise good extraction.
const LABEL_INPUT_MAX = 300;

const intakeLineSchema = z.object({
  label: z.string().max(LABEL_INPUT_MAX).nullable(),
  modelId: z.string().nullable(), // checked against the catalogue in normalize
  modelStated: z.boolean(),
  requestsPerMonth: count(LIMITS.requestsPerMonth),
  volumeAssumed: z.boolean(), // the number rests on an assumed period or unit
  inputTokens: count(LIMITS.inputTokens),
  outputTokens: count(LIMITS.outputTokens),
  promptLength: length,
  responseLength: length,
  task: z.enum(TASKS).nullable(),
  quality: z.enum(QUALITIES).nullable(),
  hasLongSharedPrefix: z.boolean().nullable(),
  canWait: z.boolean().nullable(),
});

export const intakeOutputSchema = z.object({
  lines: z.array(intakeLineSchema).max(LIMITS.lines),
});
export type IntakeOutput = z.infer<typeof intakeOutputSchema>;
