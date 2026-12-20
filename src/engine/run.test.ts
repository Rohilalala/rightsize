import { expect, test } from "vitest";
import type { EngineData, ModelPrice } from "@/data/types";
import { fixtureData } from "@/engine/fixture";
import { runLine } from "@/engine/run";
import { TASKS, type WorkloadLine } from "@/schema/workload";

const base = {
  id: "l",
  label: "",
  modelId: "big",
  requestsPerMonth: 100_000,
  inputTokens: 1_000,
  outputTokens: 200,
  task: "classification",
  quality: "frontier",
  cachedPrefixShare: 0,
  batchableShare: 0,
  usesCaching: false,
  usesBatch: false,
} as const;

test("frontier requirement keeps the model", () => {
  const r = runLine(base, fixtureData);
  expect(r.recommendedModelId).toBe("big");
  expect(r.savings.downgrade).toBe(0);
});

test("good enough: downgrade to mid, then route half to small", () => {
  const r = runLine({ ...base, quality: "good_enough" }, fixtureData);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBe("small");
  expect(r.savings.downgrade).toBeCloseTo(1280, 6);
  expect(r.savings.routing).toBeCloseTo(144, 6);
  expect(r.optimisedCost).toBeCloseTo(176, 6);
});

test("routing is skipped for must-stay-frontier", () => {
  const r = runLine(base, fixtureData);
  expect(r.routedModelId).toBeNull();
  expect(r.savings.routing).toBe(0);
});

test("levers are not double-counted: they sum exactly to the total", () => {
  const l = {
    ...base,
    quality: "good_enough",
    requestsPerMonth: 2_592_000,
    cachedPrefixShare: 0.6,
    batchableShare: 0.3,
  } as const;
  const r = runLine(l, fixtureData);
  const sum =
    r.savings.downgrade +
    r.savings.routing +
    r.savings.batch +
    r.savings.caching;
  expect(sum).toBeCloseTo(r.currentCost - r.optimisedCost, 6);
});

test("caching is priced on the recommended model, not the replaced one", () => {
  const r = runLine(
    {
      ...base,
      quality: "cheapest",
      requestsPerMonth: 2_592_000,
      cachedPrefixShare: 0.8,
    },
    fixtureData,
  );
  expect(r.recommendedModelId).toBe("small");
  expect(r.savings.caching).toBe(0);
});

test("already using batch removes that saving", () => {
  const r = runLine(
    { ...base, batchableShare: 1, usesBatch: true },
    fixtureData,
  );
  expect(r.currentCost).toBeCloseTo(800, 6);
  expect(r.savings.batch).toBe(0);
});

test("never recommends a pricier model", () => {
  const r = runLine(
    { ...base, modelId: "small", task: "agentic" },
    fixtureData,
  );
  expect(r.recommendedModelId).toBe("small");
  expect(r.optimisedCost).toBeLessThanOrEqual(r.currentCost);
  expect(r.notes.join(" ")).toMatch(/below/i);
});

test("top three options are sorted by cost and meet the requirement", () => {
  const r = runLine({ ...base, quality: "cheapest" }, fixtureData);
  expect(r.options.map((o) => o.modelId)).toEqual(["small", "mid", "big"]);
});

test("a legacy current model with no tiers is moved and never offered", () => {
  const old: ModelPrice = {
    id: "old",
    provider: "openai",
    name: "Old",
    role: "legacy",
    inputPerM: 5,
    outputPerM: 15,
    caching: { kind: "none" },
    batchDiscount: null,
    sourceUrl: "https://example.com/old",
    checkedOn: "2026-01-01",
  };
  const r = runLine(
    { ...base, modelId: "old", quality: "good_enough" },
    {
      ...fixtureData,
      snapshot: {
        ...fixtureData.snapshot,
        models: [...fixtureData.snapshot.models, old],
      },
    },
  );
  expect(r.recommendedModelId).toBe("mid");
  expect(r.options.map((o) => o.modelId)).not.toContain("old");
});

test("a published shutdown date and a model note reach the notes", () => {
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) =>
        m.id === "big"
          ? { ...m, retiresOn: "2027-01-14", note: "Fixture caveat." }
          : m,
      ),
    },
  };
  const notes = runLine(base, data).notes;
  expect(notes.join(" ")).toContain("2027-01-14");
  expect(notes).toContain("Fixture caveat.");
});

test("long prompts get the base-rate note", () => {
  const r = runLine({ ...base, inputTokens: 150_000 }, fixtureData);
  expect(r.notes.join(" ")).toContain("100,000");
});

test("savings are never negative and sum to the total on varied lines", () => {
  const lines: WorkloadLine[] = [
    {
      ...base,
      quality: "good_enough",
      requestsPerMonth: 2_592_000,
      cachedPrefixShare: 0.6,
      batchableShare: 0.3,
    },
    {
      ...base,
      requestsPerMonth: 500_000,
      cachedPrefixShare: 0.5,
      batchableShare: 0.5,
      usesCaching: true,
    },
    // Batch would raise this one's cost: batched requests lose mid's cache hits.
    {
      ...base,
      modelId: "mid",
      quality: "good_enough",
      requestsPerMonth: 2_592_000,
      outputTokens: 10,
      cachedPrefixShare: 0.9,
      batchableShare: 0.5,
    },
  ];
  for (const l of lines) {
    const r = runLine(l, fixtureData);
    const s = Object.values(r.savings);
    for (const v of s) expect(v).toBeGreaterThanOrEqual(0);
    const sum = s.reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(r.currentCost - r.optimisedCost, 6);
  }
});

test("a costlier switch that pays off through later levers is recommended", () => {
  const cur: ModelPrice = {
    id: "cur",
    provider: "openai",
    name: "Cur",
    role: "mid",
    inputPerM: 2,
    outputPerM: 6,
    caching: { kind: "none" },
    batchDiscount: null,
    sourceUrl: "https://example.com/cur",
    checkedOn: "2026-01-01",
  };
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: [
        ...fixtureData.snapshot.models.map((m) =>
          m.id === "mid" ? { ...m, inputPerM: 2.2, outputPerM: 6.6 } : m,
        ),
        cur,
      ],
    },
    tiers: [
      ...fixtureData.tiers,
      ...TASKS.map((task) => ({
        modelId: "cur",
        task,
        tier: "B" as const,
        sourceUrl: "https://example.com/cur",
        judgment: false,
      })),
    ],
  };
  const r = runLine(
    { ...base, modelId: "cur", quality: "good_enough", batchableShare: 1 },
    data,
  );
  expect(r.currentCost).toBeCloseTo(320, 6);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBe("small");
  expect(r.optimisedCost).toBeCloseTo(104, 6);
  expect(r.savings.downgrade).toBe(0);
  expect(r.savings.routing).toBeCloseTo(128, 6);
  expect(r.savings.batch).toBeCloseTo(88, 6);
  expect(r.savings.caching).toBe(0);
  const sum = Object.values(r.savings).reduce((a, b) => a + b, 0);
  expect(sum).toBeCloseTo(216, 6);
  expect(r.options[0].modelId).toBe("mid");
  expect(r.notes.join(" ")).toContain("pays off");
});
