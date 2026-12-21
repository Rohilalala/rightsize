import { newId } from "@/components/form/draft";
import { TOKEN_DEFAULTS } from "@/data/defaults";
import { type DraftLine, LIMITS, type WorkloadLine } from "@/schema/workload";
import { isGrounded } from "./grounding";
import { intakeOutputSchema } from "./schema";

// Share of input assumed to repeat when a long system prompt or shared context is mentioned.
export const SHARED_PREFIX_SHARE = 0.6;
// Share of requests assumed able to wait when the work is described as batch, nightly or offline.
export const CAN_WAIT_SHARE = 1;

export type NormalizeResult =
  | { ok: true; lines: DraftLine[] }
  | { ok: false; reason: "invalid_output" | "no_workload" };

// Cuts to at most `max` UTF-16 units (what the form's schema counts) without
// splitting a character made of two units, such as an emoji.
// ponytail: whole code points, not graphemes; a joined emoji sequence can lose its tail.
function cut(text: string, max: number): string {
  let out = "";
  for (const ch of text) {
    if (out.length + ch.length > max) break;
    out += ch;
  }
  return out;
}

// Model output → draft form lines. Every value the user did not state is
// filled from a fixed default and listed in `inferred`; a missing volume or an
// unknown model stays null for the user to fill. A number the model returned is
// also listed when it rests on an assumption or cannot be traced to
// `description`, the visitor's own text; it is kept either way.
export function normalize(
  raw: unknown,
  modelIds: readonly string[],
  description: string,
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

    const untraced = (n: number | null) =>
      n !== null && !isGrounded(n, description);

    const wanted = l.modelId?.toLowerCase();
    const modelId = modelIds.find((id) => id.toLowerCase() === wanted) ?? null;
    if (modelId !== null && !l.modelStated) inferred.push("modelId");
    if (
      l.requestsPerMonth !== null &&
      (l.volumeAssumed || untraced(l.requestsPerMonth))
    ) {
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
    if (untraced(l.inputTokens)) inferred.push("inputTokens");
    if (untraced(l.outputTokens)) inferred.push("outputTokens");
    // false means the user said "none" / "not waitable": 0, stated. null is 0, unconfirmed.
    if (l.hasLongSharedPrefix !== false) inferred.push("cachedPrefixShare");
    if (l.canWait !== false) inferred.push("batchableShare");

    return {
      id: newId(),
      label: cut((l.label ?? "").trim(), LIMITS.label).trimEnd(),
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
