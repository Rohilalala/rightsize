import { newId } from "@/components/form/draft";
import { TOKEN_DEFAULTS } from "@/data/defaults";
import { type DraftLine, LIMITS, type WorkloadLine } from "@/schema/workload";
import { intakeOutputSchema } from "./schema";

// Share of input assumed to repeat when a long system prompt or shared context is mentioned.
export const SHARED_PREFIX_SHARE = 0.6;
// Share of requests assumed able to wait when the work is described as batch, nightly or offline.
export const CAN_WAIT_SHARE = 1;

export type NormalizeResult =
  | { ok: true; lines: DraftLine[] }
  | { ok: false; reason: "invalid_output" | "no_workload" };

// Model output → draft form lines. Every value the user did not state is
// filled from a fixed default and listed in `inferred`. Two never are: a
// missing volume and an unknown model stay null for the user to fill. A volume
// that rests on an assumption is kept and listed in `inferred`.
export function normalize(
  raw: unknown,
  modelIds: readonly string[],
): NormalizeResult {
  const parsed = intakeOutputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid_output" };
  if (parsed.data.lines.length === 0)
    return { ok: false, reason: "no_workload" };

  const lines = parsed.data.lines.map((l): DraftLine => {
    const inferred: (keyof WorkloadLine)[] = [];
    const fill = <K extends keyof WorkloadLine>(
      key: K,
      given: WorkloadLine[K] | null,
      fallback: WorkloadLine[K],
    ): WorkloadLine[K] => {
      if (given !== null) return given;
      inferred.push(key);
      return fallback;
    };

    const modelId =
      l.modelId !== null && modelIds.includes(l.modelId) ? l.modelId : null;
    if (modelId !== null && !l.modelStated) inferred.push("modelId");
    if (l.requestsPerMonth !== null && l.volumeAssumed) {
      inferred.push("requestsPerMonth");
    }
    const task = fill("task", l.task, "chat");
    const quality = fill("quality", l.quality, "good_enough");
    const tokens = TOKEN_DEFAULTS[task];
    const inputTokens = fill(
      "inputTokens",
      l.inputTokens,
      tokens.input[l.promptLength ?? "medium"],
    );
    const outputTokens = fill(
      "outputTokens",
      l.outputTokens,
      tokens.output[l.responseLength ?? "medium"],
    );
    // false means the user said "none" / "not waitable": 0, stated. null is 0, unconfirmed.
    if (l.hasLongSharedPrefix !== false) inferred.push("cachedPrefixShare");
    if (l.canWait !== false) inferred.push("batchableShare");

    return {
      id: newId(),
      label: (l.label ?? "").trim().slice(0, LIMITS.label).trimEnd(),
      modelId,
      requestsPerMonth: l.requestsPerMonth,
      inputTokens,
      outputTokens,
      task,
      quality,
      cachedPrefixShare: l.hasLongSharedPrefix ? SHARED_PREFIX_SHARE : 0,
      batchableShare: l.canWait ? CAN_WAIT_SHARE : 0,
      usesCaching: false,
      usesBatch: false,
      inferred,
    };
  });
  return { ok: true, lines };
}
