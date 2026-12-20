import { expect, test } from "vitest";
import type { EngineData, ModelPrice, Tier, TierEntry } from "@/data/types";
import { TRADE_OFF } from "@/engine/explain";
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

const [fixtureMid] = fixtureData.snapshot.models.filter((m) => m.id === "mid");
const model = (id: string, p: Partial<ModelPrice>): ModelPrice => ({
  id,
  provider: "openai",
  name: id,
  role: "mid",
  inputPerM: 1,
  outputPerM: 1,
  caching: { kind: "none" },
  batchDiscount: null,
  sourceUrl: `https://example.com/${id}`,
  checkedOn: "2026-01-01",
  ...p,
});
const tiersFor = (modelId: string, tier: Tier): TierEntry[] =>
  TASKS.map((task) => ({
    modelId,
    task,
    tier,
    sourceUrl: `https://example.com/${modelId}/tier`,
    judgment: false,
  }));
// fixtureData with models placed before and after its own, plus tier entries.
const withModels = (
  before: ModelPrice[],
  after: ModelPrice[],
  tiers: TierEntry[],
): EngineData => ({
  ...fixtureData,
  snapshot: {
    ...fixtureData.snapshot,
    models: [...before, ...fixtureData.snapshot.models, ...after],
  },
  tiers: [...fixtureData.tiers, ...tiers],
});

test("frontier requirement keeps the model", () => {
  const r = runLine(base, fixtureData);
  expect(r.recommendedModelId).toBe("big");
  expect(r.savings.downgrade).toBe(0);
  expect(r.reason).toBe(
    "Keep Big: it is the cheapest model rated tier A for classification tasks; no other lever lowers this line's cost.",
  );
});

test("good enough: downgrade to mid, then route half to small", () => {
  const r = runLine({ ...base, quality: "good_enough" }, fixtureData);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBe("small");
  expect(r.routedShare).toBe(0.5);
  expect(r.savings.downgrade).toBeCloseTo(1280, 6);
  expect(r.savings.routing).toBeCloseTo(144, 6);
  expect(r.optimisedCost).toBeCloseTo(176, 6);
  expect(Object.keys(r.costEntering)).toEqual([
    "downgrade",
    "routing",
    "caching",
    "batch",
  ]);
  expect(r.costEntering).toEqual({
    downgrade: expect.closeTo(1600, 6),
    routing: expect.closeTo(320, 6),
    caching: expect.closeTo(176, 6),
    batch: expect.closeTo(176, 6),
  });
  expect(r.reason).toBe(
    "Switch from Big to Mid, rated tier B for classification tasks, which meets the requirement; with the model switch and routing, this line costs 89% less.",
  );
});

test("routing is skipped for must-stay-frontier", () => {
  const r = runLine(base, fixtureData);
  expect(r.routedModelId).toBeNull();
  expect(r.routedShare).toBe(0);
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
  expect(r.costEntering).toEqual({
    downgrade: expect.closeTo(320, 6),
    routing: expect.closeTo(352, 6),
    caching: expect.closeTo(192, 6),
    batch: expect.closeTo(192, 6),
  });
  expect(r.meterlineSaving).toBe(r.optimisedCost * 0.2);
  expect(r.meterlineSaving).toBeCloseTo(20.8, 6);
  expect(r.options[0].modelId).toBe("mid");
  expect(r.notes.join(" ")).toContain("pays off");
});

const cacheLine = {
  ...base,
  requestsPerMonth: 2_592_000,
  outputTokens: 10,
  cachedPrefixShare: 0.9,
} as const;

test("caching is weighed before batch, since batched requests lose the cache", () => {
  const a = runLine({ ...cacheLine, batchableShare: 1 }, fixtureData);
  expect(a.currentCost).toBeCloseTo(26_697.6, 6);
  expect(a.optimisedCost).toBeCloseTo(5_702.4, 1);
  expect(a.savings.batch).toBe(0);
  expect(a.savings.caching).toBeCloseTo(20_995.2, 1);
  expect(a.reason).toBe(
    "Keep Big: it is the cheapest model rated tier A for classification tasks; with caching, this line costs 79% less.",
  );
  const b = runLine({ ...cacheLine, batchableShare: 0.5 }, fixtureData);
  expect(b.optimisedCost).toBeCloseTo(5_702.4, 1);
  expect(b.savings.batch).toBe(0);
});

test("batch still applies when caching saves nothing", () => {
  const r = runLine(
    { ...cacheLine, cachedPrefixShare: 0, batchableShare: 1 },
    fixtureData,
  );
  expect(r.optimisedCost).toBeCloseTo(13_348.8, 6);
  expect(r.savings.caching).toBe(0);
  expect(r.savings.batch).toBeCloseTo(13_348.8, 6);
});

test("ties go to the current model, then its provider, then model ID", () => {
  const twin = (id: string, provider: ModelPrice["provider"]) => ({
    ...fixtureMid,
    id,
    name: id,
    provider,
  });
  // a-twin sorts before mid by ID, but mid is the current model.
  const one = withModels(
    [twin("a-twin", "openai")],
    [],
    tiersFor("a-twin", "B"),
  );
  const r1 = runLine({ ...base, modelId: "mid", quality: "good_enough" }, one);
  expect(r1.recommendedModelId).toBe("mid");
  // The current model (legacy) is no candidate: three candidates tie at 176.
  const old = model("old", { role: "legacy", inputPerM: 5, outputPerM: 15 });
  const two = withModels(
    [twin("z-same", "openai")],
    [twin("a-other", "anthropic"), old],
    [...tiersFor("z-same", "B"), ...tiersFor("a-other", "B")],
  );
  const r2 = runLine({ ...base, modelId: "old", quality: "good_enough" }, two);
  expect(r2.recommendedModelId).toBe("mid");
  expect(r2.options.map((o) => o.modelId)).toEqual([
    "mid",
    "z-same",
    "a-other",
  ]);
});

test("routing is not applied when it would not lower the cost", () => {
  // Halving mid's traffic halves its cache hit rate, so sending half to the
  // slightly cheaper uncached `lite` costs more than keeping it all on mid.
  const lite = model("lite", { inputPerM: 1.5, outputPerM: 4 });
  const withLite = withModels([], [lite], tiersFor("lite", "C"));
  const data: EngineData = {
    ...withLite,
    snapshot: {
      ...withLite.snapshot,
      models: withLite.snapshot.models.filter((m) => m.id !== "small"),
    },
  };
  const r = runLine(
    {
      ...base,
      modelId: "mid",
      quality: "good_enough",
      requestsPerMonth: 8_640,
      cachedPrefixShare: 0.9,
    },
    data,
  );
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBeNull();
  expect(r.routedShare).toBe(0);
  expect(r.savings.routing).toBe(0);
  const routing = r.math.find((s) => s.step === "routing");
  expect(routing?.inputs).toMatchObject({ "lite.share": 0.5, applied: "no" });
});

test("a kept current model with no tier entry gets no 'below' note", () => {
  const old = model("old", {
    name: "Old",
    role: "legacy",
    inputPerM: 0.1,
    outputPerM: 0.1,
  });
  const r = runLine({ ...base, modelId: "old" }, withModels([], [old], []));
  expect(r.recommendedModelId).toBe("old");
  expect(r.notes.join(" ")).not.toMatch(/below/i);
  expect(r.notes).toContain(
    "No public tier evidence exists for Old on classification tasks; it was kept because no rated model that meets the requirement costs less.",
  );
});

test("a legacy model is never a candidate, even rated A and cheapest", () => {
  const old = model("old", { role: "legacy", inputPerM: 0.1, outputPerM: 0.1 });
  const r = runLine(
    { ...base, quality: "good_enough" },
    withModels([], [old], tiersFor("old", "A")),
  );
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBe("small");
  expect(r.options.map((o) => o.modelId)).not.toContain("old");
});

test("trade-off sentences cover all four cases", () => {
  const data = withModels(
    [],
    [
      model("rival", { provider: "anthropic", inputPerM: 1, outputPerM: 3 }),
      model("openw", {
        provider: "open_weight",
        inputPerM: 0.5,
        outputPerM: 1.5,
      }),
    ],
    [...tiersFor("rival", "B"), ...tiersFor("openw", "B")],
  );
  const onMid = runLine(
    { ...base, modelId: "mid", quality: "good_enough" },
    data,
  );
  expect(onMid.options.map((o) => [o.modelId, o.tradeOff])).toEqual([
    ["openw", TRADE_OFF.openWeight],
    ["rival", TRADE_OFF.otherProvider],
    ["mid", "No change."],
  ]);
  const onSmall = runLine(
    { ...base, modelId: "small", quality: "good_enough" },
    data,
  );
  expect(onSmall.options.map((o) => [o.modelId, o.tradeOff])).toEqual([
    ["openw", TRADE_OFF.openWeight],
    ["rival", TRADE_OFF.otherProvider],
    ["mid", TRADE_OFF.sameProvider],
  ]);
});

test("each math step cites the sources and dates of the models it priced", () => {
  const dates: Record<string, string> = {
    big: "2026-01-01",
    mid: "2026-02-02",
    small: "2026-03-03",
  };
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) => ({
        ...m,
        sourceUrl: `https://${m.id}.test/price`,
        caching:
          m.caching.kind === "none"
            ? m.caching
            : { ...m.caching, sourceUrl: `https://${m.id}.test/cache` },
        batchSourceUrl:
          m.batchDiscount === null ? undefined : `https://${m.id}.test/batch`,
        checkedOn: dates[m.id],
      })),
    },
    tiers: fixtureData.tiers.map((t) => ({
      ...t,
      sourceUrl: `https://tier.test/${t.modelId}`,
    })),
    routingSourceUrl: "https://routing.test",
  };
  const r = runLine({ ...base, quality: "good_enough" }, data);
  const big = ["price", "cache", "batch"].map((k) => `https://big.test/${k}`);
  const mid = ["price", "cache", "batch"].map((k) => `https://mid.test/${k}`);
  const small = ["https://small.test/price"];
  const want: [string, string[], string][] = [
    ["baseline", big, "2026-01-01"],
    ["downgrade", [...big, ...mid, "https://tier.test/mid"], "2026-02-02"],
    ["routing", [...mid, ...small, "https://routing.test"], "2026-03-03"],
    ["caching", [...mid, ...small], "2026-03-03"],
    ["batch", [...mid, ...small], "2026-03-03"],
    ["meterline", [...mid, ...small], "2026-03-03"],
  ];
  expect(
    r.math.map((s) => [s.step, [...s.sourceUrls].sort(), s.checkedOn]),
  ).toEqual(want.map(([step, urls, day]) => [step, [...urls].sort(), day]));
});

test("the math trail carries every number its cost uses", () => {
  const r = runLine(
    { ...base, batchableShare: 1, usesBatch: true },
    fixtureData,
  );
  const [baseline] = r.math;
  expect(baseline.step).toBe("baseline");
  expect(baseline.inputs).toMatchObject({
    requestsPerMonth: 100_000,
    inputTokens: 1_000,
    outputTokens: 200,
    batch: "on",
    batchableShare: 1,
    "big.share": 1,
    "big.inputPerM": 10,
    "big.outputPerM": 30,
    "big.batchDiscount": 0.5,
  });
  expect(baseline.inputs.cost).toBeCloseTo(800, 6);
});
