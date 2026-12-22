import { expect, test } from "vitest";
import { engineData } from "@/data";
import { runEngine } from "@/engine";
import type { WorkloadLine } from "@/schema/workload";
import {
  constantTables,
  INPUT_LABELS,
  inputLabel,
  splitInputs,
  stepRows,
} from "./inputs";
import { modelNamesFrom } from "./view";

const names = modelNamesFrom(engineData.snapshot);
const line = (o: Partial<WorkloadLine>): WorkloadLine => ({
  id: "a",
  label: "",
  modelId: "gpt-4o",
  requestsPerMonth: 200_000,
  inputTokens: 800,
  outputTokens: 50,
  task: "classification",
  quality: "cheapest",
  cachedPrefixShare: 0.6,
  batchableShare: 1,
  usesCaching: false,
  usesBatch: false,
  ...o,
});
// A switch with batch, a switch with routing, and a line where nothing changes.
const result = runEngine(
  {
    lines: [
      line({}),
      line({
        id: "b",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 40_000,
        inputTokens: 6_000,
        outputTokens: 500,
        task: "chat",
        quality: "good_enough",
        cachedPrefixShare: 0.7,
        batchableShare: 0,
      }),
      line({ id: "c", modelId: "gpt-6-luna", batchableShare: 0 }),
    ],
  },
  engineData,
);

test("inputLabel: plain words, with the model's display name", () => {
  expect(inputLabel("requestsPerMonth", names)).toBe("Requests per month");
  expect(inputLabel("inputTokens", names)).toBe("Input tokens per request");
  expect(inputLabel("cachedPrefixShare", names)).toBe(
    "Share of the prompt that repeats",
  );
  expect(inputLabel("cost", names)).toBe("Cost after this step");
  expect(inputLabel("gpt-4o.inputPerM", names)).toBe(
    "GPT-4o input price per 1M tokens",
  );
  expect(inputLabel("gpt-6.1-terra.cacheHitRate", names)).toBe(
    "GPT-6.1 Terra cache hit rate",
  );
  expect(inputLabel("Qwen/Qwen3.5-9B.batchDiscount", names)).toBe(
    "Qwen3.5 9B batch discount",
  );
});

test("inputLabel: an unknown key becomes spaced words, never raw camelCase", () => {
  expect(inputLabel("someNewInput", names)).toBe("Some new input");
  expect(inputLabel("gpt-4o.fooBarBaz", names)).toBe("GPT-4o foo bar baz");
  expect(inputLabel("mystery-model.inputPerM", names)).toBe(
    "mystery-model input price per 1M tokens",
  );
});

test("every input the engine emits has a plain label", () => {
  const fields = new Set(
    result.lines.flatMap((l) =>
      l.math.flatMap((m) =>
        Object.keys(m.inputs).map((k) => k.slice(k.lastIndexOf(".") + 1)),
      ),
    ),
  );
  expect([...fields].filter((f) => !(f in INPUT_LABELS))).toEqual([]);
});

test("splitInputs: nothing lost, nothing shown twice, constants found from the data", () => {
  for (const l of result.lines) {
    const { constants, perStep } = splitInputs(l.math);
    const shared = new Map(constants);
    expect(perStep).toHaveLength(l.math.length);
    l.math.forEach((step, i) => {
      const own = new Map(perStep[i]);
      for (const [key, value] of Object.entries(step.inputs)) {
        // Each value is shown once: under its step or in the shared table.
        expect(own.has(key) !== shared.has(key)).toBe(true);
        expect(own.has(key) ? own.get(key) : shared.get(key)).toBe(value);
      }
      for (const key of own.keys()) expect(key in step.inputs).toBe(true);
    });
    // The line's volume and every involved model's prices are constants;
    // each step keeps its own cost.
    expect(shared.get("requestsPerMonth")).toBe(
      l.math[0].inputs.requestsPerMonth,
    );
    expect(shared.has(`${l.currentModelId}.inputPerM`)).toBe(true);
    expect(shared.has(`${l.recommendedModelId}.outputPerM`)).toBe(true);
    for (const own of perStep)
      expect(own.some(([k]) => k === "cost" || k === "optimisedCost")).toBe(
        l.math.length > 0,
      );
  }
  // The routed line's model shares change by step, so they stay per step;
  // the recommended model's cache prices, first seen after step one, do not.
  const routed = splitInputs(result.lines[1].math);
  expect(routed.constants.some(([k]) => k.endsWith(".share"))).toBe(false);
  expect(routed.constants.map(([k]) => k)).toContain(
    "gpt-6.1-terra.cacheReadPerM",
  );
  // Step results (flags and costs a step adds) never count as constants.
  for (const l of result.lines)
    expect(
      splitInputs(l.math).constants.some(([k]) =>
        ["applied", "costBefore", "meterlineDiscount"].includes(k),
      ),
    ).toBe(false);
});

test("the pivoted tables hold every input once, under its own step or model", () => {
  for (const l of result.lines) {
    const { constants, perStep } = splitInputs(l.math);
    const { line, models, terms } = constantTables(constants);
    const back = [
      ...line,
      ...terms.flatMap((r) =>
        r.cells.flatMap((v, i) =>
          v === undefined ? [] : [[`${models[i]}.${r.key}`, v]],
        ),
      ),
    ];
    expect(back).toHaveLength(constants.length);
    expect(new Map(back as [string, number | string][])).toEqual(
      new Map(constants),
    );
    const rows = stepRows(perStep);
    perStep.forEach((entries, i) => {
      expect(
        new Map(
          rows.flatMap((r) =>
            r.cells[i] === undefined ? [] : [[r.key, r.cells[i]] as const],
          ),
        ),
      ).toEqual(new Map(entries));
    });
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
    // The answer first.
    expect(rows[0].key).toBe("applied");
  }
});
