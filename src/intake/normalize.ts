import { newId } from "@/components/form/draft";
import { TOKEN_DEFAULTS } from "@/data/defaults";
import { vagueQuality } from "@/schema/quality";
import {
  type DraftLine,
  LIMITS,
  lineSchema,
  type WorkloadLine,
} from "@/schema/workload";
import { isGrounded, isStated } from "./grounding";
import { intakeOutputSchema } from "./schema";

// Share of input assumed to repeat when a long system prompt or shared context is mentioned.
export const SHARED_PREFIX_SHARE = 0.6;
// Share of requests assumed able to wait when the work is described as batch, nightly or offline.
export const CAN_WAIT_SHARE = 1;

// `inferred` is always listed in the line's field order.
const FIELD_ORDER = lineSchema.keyof().options;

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

// The browser's schema refuses control characters and lone surrogates, after
// the call is paid for.
const clean = (label: string) =>
  label
    .replace(/\p{Cs}/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();

// Model output → draft form lines. Every value the user did not state is
// filled from a fixed default and listed in `inferred`; a missing volume or an
// unknown model stays null for the user to fill. A number the model returned is
// also listed when it rests on an assumption or cannot be traced to
// `description`, the visitor's own text: a token count must be written there
// (`isStated`), a volume may come from allowed arithmetic (`isGrounded`). The
// number is kept either way.
// `named` holds the models the description names exactly, read by plain code
// (`namedModels`). A model the helper calls stated that is not among them is a
// slip: with one such line and one named model unused, that model is meant;
// either way the line's model is marked to check.
export function normalize(
  raw: unknown,
  modelIds: readonly string[],
  description: string,
  named: readonly string[] = modelIds,
): NormalizeResult {
  const parsed = intakeOutputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid_output" };
  if (parsed.data.lines.length === 0)
    return { ok: false, reason: "no_workload" };

  const known = (id: string | null) =>
    modelIds.find((m) => m.toLowerCase() === id?.toLowerCase()) ?? null;
  const slips = parsed.data.lines.filter((l) => {
    const id = known(l.modelId);
    return l.modelStated && id !== null && !named.includes(id);
  });
  const unused = named.filter(
    (id) => !parsed.data.lines.some((l) => known(l.modelId) === id),
  );
  const meant = slips.length === 1 && unused.length === 1 ? unused[0] : null;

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

    const unstated = (n: number | null) =>
      n !== null && !isStated(n, description);

    const slip = slips.includes(l);
    const modelId = (slip && meant) || known(l.modelId);
    if (modelId !== null && (slip || !l.modelStated)) inferred.push("modelId");
    if (
      l.requestsPerMonth !== null &&
      (l.volumeAssumed || !isGrounded(l.requestsPerMonth, description))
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
    // "Medium" or "high effort" is a setting of one model, not a requirement.
    if (l.quality !== null && vagueQuality(description))
      inferred.push("quality");
    if (unstated(l.inputTokens)) inferred.push("inputTokens");
    if (unstated(l.outputTokens)) inferred.push("outputTokens");
    // false means the user said "none" / "not waitable": 0, stated. null is 0, unconfirmed.
    if (l.hasLongSharedPrefix !== false) inferred.push("cachedPrefixShare");
    if (l.canWait !== false) inferred.push("batchableShare");

    return {
      id: newId(),
      label: cut(clean(l.label ?? ""), LIMITS.label).trimEnd(),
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
      inferred: FIELD_ORDER.filter((k) => inferred.includes(k)),
    };
  });
  return { ok: true, lines };
}
