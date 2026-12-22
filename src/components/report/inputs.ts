import type { MathStep } from "@/engine";

// Plain names for the math trail's inputs. A model's inputs are keyed
// "<model ID>.<field>" and read "<model name> <field label, lower case>".
export const INPUT_LABELS: Record<string, string> = {
  requestsPerMonth: "Requests per month",
  inputTokens: "Input tokens per request",
  outputTokens: "Output tokens per request",
  batch: "Batch API",
  batchableShare: "Share of requests that can wait",
  explicitCaching: "Explicit prompt caching",
  cachedPrefixShare: "Share of the prompt that repeats",
  share: "Share of requests",
  inputPerM: "Input price per 1M tokens",
  outputPerM: "Output price per 1M tokens",
  batchDiscount: "Batch discount",
  offPeakFactor: "Price factor for off-peak hours",
  caching: "Prompt caching",
  cacheReadPerM: "Cache read price per 1M tokens",
  cacheWritePerM: "Cache write price per 1M tokens",
  cacheTtlSeconds: "Cache lifetime in seconds",
  cacheHitRate: "Cache hit rate",
  requestsSharingCache: "Requests sharing the cache per month",
  cacheMinPrefixTokens: "Minimum cacheable prefix in tokens",
  cost: "Cost after this step",
  costBefore: "Cost before this step",
  costIfApplied: "Cost if applied",
  applied: "Applied",
  optimisedCost: "Optimised cost",
  meterlineDiscount: "Committed-capacity discount",
  meterlineSaving: "Meterline saving",
  finalCostWithRouting: "Final cost with routing",
  finalCostWithoutRouting: "Final cost without routing",
};

// "someNewInput" → "Some new input": a key the map does not know yet.
const words = (key: string) => {
  const s = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function inputLabel(key: string, names: Record<string, string>) {
  const dot = key.lastIndexOf(".");
  const field = key.slice(dot + 1);
  const label = INPUT_LABELS[field] ?? words(field);
  if (dot === -1) return label;
  const id = key.slice(0, dot);
  return `${names[id] ?? id} ${lower(label)}`;
}

type Entry = [string, number | string];

// A line's inputs split into those that stay the same in every step and those
// each step shows. A field (the key without its model prefix) is constant if
// no key of that field changes value between steps and it describes the line
// or a model: the first step has it, or it is a model's own (prefixed) term.
// So volumes, prices and model terms are shown once; shares, flags, hit rates
// and costs stay with their step whenever they change; and what only a step
// adds (applied, cost before, discounts) always stays with that step.
export function splitInputs(steps: MathStep[]): {
  constants: Entry[];
  perStep: Entry[][];
} {
  const field = (key: string) => key.slice(key.lastIndexOf(".") + 1);
  const inFirst = new Set(Object.keys(steps[0]?.inputs ?? {}).map(field));
  const first = new Map<string, number | string>();
  const varies = new Set<string>();
  for (const step of steps)
    for (const [key, value] of Object.entries(step.inputs)) {
      if (!first.has(key)) first.set(key, value);
      else if (first.get(key) !== value) varies.add(field(key));
    }
  const constant = (key: string) =>
    (inFirst.has(field(key)) || key.includes(".")) && !varies.has(field(key));
  return {
    constants: [...first].filter(([key]) => constant(key)),
    perStep: steps.map((s) =>
      Object.entries(s.inputs).filter(([key]) => !constant(key)),
    ),
  };
}

// One row of a pivoted table: the input's key and its value in each column
// (undefined where that column has none).
export interface PivotRow {
  key: string;
  cells: (number | string | undefined)[];
}

function pivot(columns: Entry[][]): PivotRow[] {
  const keys = [...new Set(columns.flatMap((c) => c.map(([key]) => key)))];
  const maps = columns.map((c) => new Map(c));
  return keys.map((key) => ({ key, cells: maps.map((m) => m.get(key)) }));
}

// What a reader looks for first: was it applied, and what did it do to the
// cost. Everything else follows in the engine's order.
const FIRST = ["applied", "costBefore", "costIfApplied", "cost"];
const rank = (key: string) => {
  const i = FIRST.indexOf(key);
  return i === -1 ? FIRST.length : i;
};

// The inputs each step has of its own, as one table: a row per input, a
// column per step.
export const stepRows = (perStep: Entry[][]): PivotRow[] =>
  pivot(perStep).sort((a, b) => rank(a.key) - rank(b.key));

// The inputs that stay the same: the line's own, and the models' terms as one
// table with a row per term and a column per model.
export function constantTables(constants: Entry[]): {
  line: Entry[];
  models: string[]; // model IDs, one per column
  terms: PivotRow[]; // keys without the model prefix
} {
  const byModel = new Map<string, Entry[]>();
  const line: Entry[] = [];
  for (const [key, value] of constants) {
    const dot = key.lastIndexOf(".");
    if (dot === -1) {
      line.push([key, value]);
      continue;
    }
    const id = key.slice(0, dot);
    byModel.set(id, [...(byModel.get(id) ?? []), [key.slice(dot + 1), value]]);
  }
  return {
    line,
    models: [...byModel.keys()],
    terms: pivot([...byModel.values()]),
  };
}
