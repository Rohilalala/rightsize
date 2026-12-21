import { describe, expect, test } from "vitest";
import type { z } from "zod";
import { engineData } from "@/data";
import { type EngineResult, type LineResult, runEngine } from "@/engine";
import type { Workload, WorkloadLine } from "@/schema/workload";
import { resultSchema } from "@/server/result-schema";

const base: WorkloadLine = {
  id: "l1",
  label: "Support bot",
  modelId: "gpt-4o",
  requestsPerMonth: 100_000,
  inputTokens: 1_000,
  outputTokens: 200,
  task: "chat",
  quality: "good_enough",
  cachedPrefixShare: 0,
  batchableShare: 0,
  usesCaching: false,
  usesBatch: false,
};
const workloads: Record<string, Workload> = {
  "one chat line": { lines: [base] },
  "frontier, caching and batch": {
    lines: [
      {
        ...base,
        modelId: "claude-opus-5-5",
        task: "code",
        quality: "frontier",
        cachedPrefixShare: 0.7,
        batchableShare: 0.5,
      },
    ],
  },
  "several lines and tasks": {
    lines: [
      { ...base, id: "a", task: "classification", quality: "cheapest" },
      { ...base, id: "b", modelId: "claude-sonnet-4-6", task: "rag" },
      { ...base, id: "c", modelId: "gemini-4-carbon", task: "agentic" },
      { ...base, id: "d", modelId: "gpt-4o-mini", requestsPerMonth: 0 },
    ],
  },
};
const results = Object.entries(workloads).map(
  ([name, w]) => [name, runEngine(w, engineData)] as const,
);
const [[, result]] = results;

type Level = { shape: Record<string, z.ZodType> };
const line = resultSchema.shape.lines.element;
const levels: [string, (string | number)[], Level][] = [
  ["result", [], resultSchema],
  ["totals", ["totals"], resultSchema.shape.totals],
  [
    "totals.savings",
    ["totals", "savings"],
    resultSchema.shape.totals.shape.savings,
  ],
  ["grade", ["grade"], resultSchema.shape.grade],
  ["flags", ["flags"], resultSchema.shape.flags],
  ["line", ["lines", 0], line],
  ["option", ["lines", 0, "options", 0], line.shape.options.element],
  ["math step", ["lines", 0, "math", 0], line.shape.math.element],
];
// The object at `path` inside `root`.
const at = (root: unknown, path: (string | number)[]) =>
  path.reduce<unknown>(
    (o, k) => (o as Record<string | number, unknown>)[k],
    root,
  ) as Record<string, unknown>;
const passes = (r: unknown) => resultSchema.safeParse(r).success;

test.each(results)("the engine's result for %s passes", (_, r) => {
  expect(resultSchema.safeParse(r).error).toBeUndefined();
});

describe.each(levels)("%s", (_, path, schema) => {
  test("the schema names every key the engine produces", () => {
    for (const [, r] of results)
      for (const key of Object.keys(at(r, path)))
        expect(Object.keys(schema.shape)).toContain(key);
  });

  const required = Object.keys(schema.shape).filter(
    (k) => !schema.shape[k].safeParse(undefined).success,
  );
  test.each(required)("removing or corrupting %s fails", (key) => {
    const removed = structuredClone(result);
    delete at(removed, path)[key];
    expect(passes(removed)).toBe(false);
    const corrupted = structuredClone(result);
    at(corrupted, path)[key] = { corrupt: true };
    expect(passes(corrupted)).toBe(false);
  });
});

// null is how JSON stores NaN and Infinity.
test.each([
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  null,
])("a number that is %s fails", (n) => {
  for (const path of [
    ["totals", "current"],
    ["lines", 0, "currentCost"],
    ["grade", "gauges", "routing"],
  ]) {
    const r = structuredClone(result);
    at(r, path.slice(0, -1))[path.at(-1) as string] = n;
    expect(passes(r)).toBe(false);
  }
});

test("unknown keys from a newer engine are kept", () => {
  const r = structuredClone(result);
  at(r, []).addedLater = 1;
  at(r, ["lines", 0]).addedLater = 2;
  const parsed = resultSchema.parse(r);
  expect(parsed).toMatchObject(r);
  expect(parsed.addedLater).toBe(1);
  expect(parsed.lines[0].addedLater).toBe(2);
});

test("a line without priceNotes parses with an empty list; a non-list fails", () => {
  const r = structuredClone(result);
  delete at(r, ["lines", 0]).priceNotes;
  expect(resultSchema.parse(r).lines[0].priceNotes).toEqual([]);
  at(r, ["lines", 0]).priceNotes = ["Price changed on 2026-12-20"];
  expect(resultSchema.parse(r).lines[0].priceNotes).toEqual([
    "Price changed on 2026-12-20",
  ]);
  at(r, ["lines", 0]).priceNotes = "not a list";
  expect(passes(r)).toBe(false);
});

// Compile-time: the parsed output is an EngineResult today, and still is once
// the engine makes priceNotes a required string[] on every line.
type WithPriceNotes = Omit<EngineResult, "lines"> & {
  lines: (LineResult & { priceNotes: string[] })[];
};
test("the parsed output fits the engine type with and without priceNotes", () => {
  const today: EngineResult = resultSchema.parse(result);
  const later: WithPriceNotes = resultSchema.parse(result);
  expect(later.lines.every((l) => Array.isArray(l.priceNotes))).toBe(true);
  expect(today.lines).toHaveLength(later.lines.length);
});
