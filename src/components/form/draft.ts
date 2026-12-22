import { TOKEN_DEFAULTS } from "@/data/defaults";
import { inputOnly, type PriceSnapshot, type Provider } from "@/data/types";
import { bindingLimit, overLimit } from "@/schema/fit";
import {
  type DraftLine,
  type DraftWorkload,
  type TaskType,
  type Workload,
  type WorkloadLine,
  workloadSchema,
} from "@/schema/workload";

export interface ModelChoice {
  id: string;
  name: string;
  provider: Provider;
  providerLabel: string;
  legacy: boolean;
  caching: "automatic" | "explicit" | "none";
  batch: boolean;
  // A request's limits on this model (schema/fit.ts); the window is also the
  // context meter's limit.
  contextWindow?: number;
  maxInputTokens?: number;
  contextIsInputLimit?: boolean;
}

const PROVIDER_LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  open_weight: "Open-weight (Together)",
};

export function modelChoices(snapshot: PriceSnapshot): ModelChoice[] {
  return snapshot.models.map((m) => ({
    id: m.id,
    name: m.name,
    provider: m.provider,
    providerLabel: PROVIDER_LABELS[m.provider],
    legacy: inputOnly(m),
    caching: m.caching.kind,
    batch: m.batchDiscount !== null,
    contextWindow: m.contextWindow,
    maxInputTokens: m.maxInputTokens,
    contextIsInputLimit: m.contextIsInputLimit,
  }));
}

// crypto.randomUUID exists only in secure contexts (HTTPS, localhost); a phone
// testing over a LAN IP gets plain HTTP, where getRandomValues still works.
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// `id` is a parameter so the server can render a placeholder line without
// generating a random ID; every real line gets a random ID on the client.
export function emptyLine(id: string = newId()): DraftLine {
  return {
    id,
    label: "",
    modelId: null,
    requestsPerMonth: null,
    task: "chat",
    quality: "good_enough",
    inputTokens: TOKEN_DEFAULTS.chat.input.medium,
    outputTokens: TOKEN_DEFAULTS.chat.output.medium,
    cachedPrefixShare: 0,
    batchableShare: 0,
    usesCaching: false,
    usesBatch: false,
    inferred: ["inputTokens", "outputTokens"],
  };
}

export function emptyDraft(): DraftWorkload {
  return { lines: [emptyLine()] };
}

export function setField<K extends keyof WorkloadLine>(
  line: DraftLine,
  key: K,
  value: DraftLine[K],
): DraftLine {
  return {
    ...line,
    [key]: value,
    inferred: line.inferred.filter((k) => k !== key),
  };
}

// A typed whole-number field, rounded and clamped into 0 … max, so the draft
// never holds a value the schema rejects. Empty or non-numeric → null.
export function wholeNumber(raw: string, max: number): number | null {
  const n = raw.trim() === "" ? Number.NaN : Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : null;
}

// A saved line may name a model that is no longer offered; make the user choose again.
export function clearUnknownModels(
  draft: DraftWorkload,
  models: ModelChoice[],
): DraftWorkload {
  const known = new Set(models.map((m) => m.id));
  return {
    lines: draft.lines.map((line) =>
      line.modelId === null || known.has(line.modelId)
        ? line
        : setField(line, "modelId", null),
    ),
  };
}

export function setTask(line: DraftLine, task: TaskType): DraftLine {
  const next = setField(line, "task", task);
  const { input, output } = TOKEN_DEFAULTS[task];
  if (next.inferred.includes("inputTokens")) next.inputTokens = input.medium;
  if (next.inferred.includes("outputTokens")) next.outputTokens = output.medium;
  return next;
}

const MISSING: Partial<Record<keyof WorkloadLine, string>> = {
  modelId: "Choose a model",
  requestsPerMonth: "Enter requests per month",
  inputTokens: "Enter a number of tokens",
  outputTokens: "Enter a number of tokens",
};

export function toWorkload(
  draft: DraftWorkload,
):
  | { ok: true; workload: Workload }
  | { ok: false; errors: Record<string, string> } {
  // Parsing strips `inferred`, which the workload schema does not know.
  const result = workloadSchema.safeParse(draft);
  if (result.success) return { ok: true, workload: result.data };

  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".");
    if (key in errors) continue;
    const field = issue.path.at(-1) as keyof WorkloadLine;
    if (issue.code === "too_big") {
      errors[key] =
        `Enter at most ${Number(issue.maximum).toLocaleString("en-US")}`;
    } else if (issue.code === "too_small") {
      errors[key] = "Enter 0 or more";
    } else if (issue.code === "invalid_type" && issue.expected === "int") {
      errors[key] = "Enter a whole number";
    } else {
      errors[key] = MISSING[field] ?? "Check this value";
    }
  }
  return { ok: false, errors };
}

// A line whose requests do not fit its model, by the engine's own rule
// (`overLimit` in schema/fit.ts): an error on the token fields that count,
// both of them, or input alone where the limit is on input. An emptied
// field is the schema's error, not this one.
export function contextErrors(
  draft: DraftWorkload,
  models: ModelChoice[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  draft.lines.forEach((line, i) => {
    const model = models.find((m) => m.id === line.modelId);
    if (!model) return;
    if (!Number.isFinite(line.inputTokens + line.outputTokens)) return;
    const over = overLimit(model, line);
    if (!over) return;
    const message = `These requests would not fit ${model.name}'s ${over.of} of ${over.limit.toLocaleString("en-US")} tokens.`;
    errors[`lines.${i}.inputTokens`] = message;
    if (!over.inputOnly) errors[`lines.${i}.outputTokens`] = message;
  });
  return errors;
}

// The fields of a line in the order the form shows them, so the first error
// is the first invalid field on the page.
const FIELD_ORDER: string[] = [
  "label",
  "modelId",
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "task",
  "quality",
  "cachedPrefixShare",
  "batchableShare",
  "usesCaching",
  "usesBatch",
];
const place = (key: string) => {
  const [, line = "0", field = ""] = key.split(".");
  return Number(line) * 100 + FIELD_ORDER.indexOf(field);
};

// Every error the form shows: the schema's, then the context-window check
// where the schema has nothing to say, in page order.
export function formErrors(
  draft: DraftWorkload,
  models: ModelChoice[],
): Record<string, string> {
  const result = toWorkload(draft);
  const merged = {
    ...contextErrors(draft, models),
    ...(result.ok ? {} : result.errors),
  };
  return Object.fromEntries(
    Object.entries(merged).sort(([a], [b]) => place(a) - place(b)),
  );
}

// A workload row's status, in words: "Ready", "N values to check", or what
// to fix first, named by its field ("Needs a model", "Needs requests per
// month" when it is empty, "Check output tokens" when its value is wrong).
// It never repeats the field's own error message, which shows at the field.
const STATUS_NAMES: Partial<Record<keyof WorkloadLine, string>> = {
  label: "the label",
  requestsPerMonth: "requests per month",
  inputTokens: "input tokens",
  outputTokens: "output tokens",
};
export function lineStatus(
  line: DraftLine,
  errors: Partial<Record<keyof WorkloadLine, string>>,
): { kind: "ready" | "check" | "missing"; text: string } {
  if (errors.modelId) return { kind: "missing", text: "Needs a model" };
  const field = Object.keys(errors)[0] as keyof WorkloadLine | undefined;
  if (field) {
    const value = line[field];
    const empty =
      value === null || (typeof value === "number" && Number.isNaN(value));
    const name = STATUS_NAMES[field] ?? "the values";
    return { kind: "missing", text: `${empty ? "Needs" : "Check"} ${name}` };
  }
  const n = line.inferred.length;
  if (n > 0)
    return {
      kind: "check",
      text: `${n} ${n === 1 ? "value" : "values"} to check`,
    };
  return { kind: "ready", text: "Ready" };
}

// Which rows of the workload step are open: view state, never saved. From
// the last state and the lines now, the next state, or null when nothing
// changes: a line seen for the first time opens if `opens` says so, a line
// left alone opens (and stays open in its own right), and removed lines are
// forgotten. Only the visitor closes a row.
export interface Rows {
  seen: ReadonlySet<string>;
  open: ReadonlySet<string>;
}
export function nextRows(
  rows: Rows,
  lines: DraftLine[],
  opens: (line: DraftLine, index: number) => boolean,
): Rows | null {
  const ids = new Set(lines.map((l) => l.id));
  const alone = lines.length === 1 ? lines[0].id : null;
  const unseen = lines.some((l) => !rows.seen.has(l.id));
  const stale =
    [...rows.seen].some((id) => !ids.has(id)) ||
    [...rows.open].some((id) => !ids.has(id));
  if (!unseen && !stale && (alone === null || rows.open.has(alone)))
    return null;
  const open = new Set([...rows.open].filter((id) => ids.has(id)));
  lines.forEach((l, i) => {
    if (!rows.seen.has(l.id) && opens(l, i)) open.add(l.id);
  });
  if (alone !== null) open.add(alone);
  return { seen: ids, open };
}

// Whether a line shows the context meter, against which limit, and whether
// it is over it: only when it says something, at a quarter or more of the
// limit that binds the request (`bindingLimit` in schema/fit.ts, the fit
// rule's own count) or over a limit. Null for a model with no known window.
// An emptied token field counts as nothing.
export const METER_FROM = 0.25;
export function meterFor(
  model: ModelChoice,
  line: { inputTokens: number; outputTokens: number },
): {
  over: boolean;
  tokens: number;
  limit: number;
  of: string;
  inputOnly: boolean;
} | null {
  const window = model.contextWindow;
  if (window === undefined || !(window > 0)) return null;
  const size = {
    inputTokens: Number.isFinite(line.inputTokens) ? line.inputTokens : 0,
    outputTokens: Number.isFinite(line.outputTokens) ? line.outputTokens : 0,
  };
  const binding = bindingLimit(model, size);
  if (!binding) return null;
  const over = overLimit(model, size) !== null;
  return over || binding.tokens >= METER_FROM * binding.limit
    ? { over, ...binding }
    : null;
}
