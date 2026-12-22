import { describe, expect, it, test } from "vitest";
import { engineData } from "@/data";
import type { EngineData, ModelPrice, Tier, TierEntry } from "@/data/types";
import { runEngine } from "@/engine";
import { CHANGE, costOf, TODAY } from "@/engine/cost";
import { TRADE_OFF } from "@/engine/explain";
import { fixtureData } from "@/engine/fixture";
import { runLine } from "@/engine/run";
import {
  QUALITIES,
  type QualityReq,
  TASKS,
  type TaskType,
  type WorkloadLine,
} from "@/schema/workload";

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
    "Keep Big: no model rated top tier for classification or extraction costs less; no other lever shows a saving at the cautious prices used for changes.",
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
    "Switch from Big to Mid, rated strong for classification or extraction, which meets the requirement; with the model switch and routing, this line costs 89% less.",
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
  const kept =
    "Small is rated not recommended for agentic or multi-step, below the top tier this line asks for. It was kept because no model that meets the requirement costs less.";
  expect(r.options.length).toBeGreaterThan(0);
  expect(r.notes).toContain(
    `${kept} The options listed for this line show the cheapest one that does.`,
  );
  // No model rated A for agentic tasks: no options, so no pointer to them.
  const noA = runLine(
    { ...base, modelId: "small", task: "agentic" },
    {
      ...fixtureData,
      tiers: fixtureData.tiers.filter(
        (t) => !(t.modelId === "big" && t.task === "agentic"),
      ),
    },
  );
  expect(noA.options).toEqual([]);
  expect(noA.notes).toContain(kept);
});

test("the 'below' note names the rating the line asks for, in words", () => {
  const kept = (rating: string) =>
    `Small is rated not recommended for agentic or multi-step, below the ${rating} this line asks for. It was kept because no model that meets the requirement costs less. The options listed for this line show the cheapest one that does.`;
  const line = { ...base, modelId: "small", task: "agentic" } as const;
  const good = runLine({ ...line, quality: "good_enough" }, fixtureData);
  expect(good.recommendedModelId).toBe("small");
  expect(good.notes).toContain(kept("strong-or-better rating"));
  const cheapest = runLine({ ...line, quality: "cheapest" }, fixtureData);
  expect(cheapest.recommendedModelId).toBe("small");
  expect(cheapest.notes).toContain(kept("adequate-or-better rating"));
});

test("the current model's option says what keeping it involves", () => {
  // Frontier, nothing to batch or cache: keeping Big changes nothing.
  const same = runLine(base, fixtureData);
  expect(same.options.find((o) => o.modelId === "big")?.tradeOff).toBe(
    "No change needed.",
  );
  // Frontier but fully batchable: keeping Big still saves through batch.
  const cheaper = runLine({ ...base, batchableShare: 1 }, fixtureData);
  const big = cheaper.options.find((o) => o.modelId === "big");
  expect(big?.monthlyCost).toBeLessThan(cheaper.currentCost);
  expect(big?.tradeOff).toBe("Keep this model and apply the other changes.");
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

test("a shutdown date reaches the notes; a model's own note is a price note", () => {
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
  const r = runLine(base, data);
  expect(r.notes.join(" ")).toContain("2027-01-14");
  expect(r.notes).not.toContain("Fixture caveat.");
  expect(r.priceNotes).toEqual(["Fixture caveat."]);
});

test("price notes: current then recommended, each text once, never in notes", () => {
  const withNotes = (notes: Record<string, string>): EngineData => ({
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) =>
        notes[m.id] ? { ...m, note: notes[m.id] } : m,
      ),
    },
  });
  const line = { ...base, quality: "cheapest" } as const;
  const distinct = runLine(
    line,
    withNotes({ big: "Big caveat.", small: "Small caveat." }),
  );
  expect(distinct.recommendedModelId).toBe("small");
  expect(distinct.priceNotes).toEqual(["Big caveat.", "Small caveat."]);
  const shared = runLine(
    line,
    withNotes({ big: "Shared caveat.", small: "Shared caveat." }),
  );
  expect(shared.priceNotes).toEqual(["Shared caveat."]);
  for (const r of [distinct, shared])
    expect(r.notes.filter((n) => /caveat/.test(n))).toEqual([]);
});

test("price notes include the routed model's, after current and recommended", () => {
  const withNotes = (notes: Record<string, string>): EngineData => ({
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) =>
        notes[m.id] ? { ...m, note: notes[m.id] } : m,
      ),
    },
  });
  // Big → Mid, with the easy half routed to Small.
  const line = { ...base, quality: "good_enough" } as const;
  const routedOnly = runLine(line, withNotes({ small: "Small caveat." }));
  expect([routedOnly.recommendedModelId, routedOnly.routedModelId]).toEqual([
    "mid",
    "small",
  ]);
  expect(routedOnly.priceNotes).toEqual(["Small caveat."]);
  const all = runLine(
    line,
    withNotes({
      big: "Big caveat.",
      mid: "Mid caveat.",
      small: "Small caveat.",
    }),
  );
  expect(all.priceNotes).toEqual([
    "Big caveat.",
    "Mid caveat.",
    "Small caveat.",
  ]);
});

// Small's price band starts above 100,000 input tokens and multiplies both
// prices by 5. Per request, 150,000 in and 200 out: big (150,000 × 10 + 200 ×
// 30) / 1M = $1.506, mid (150,000 × 2 + 200 × 6) / 1M = $0.3012, small past
// its band (150,000 × 1 + 200 × 3) / 1M = $0.1506. At 100,000 requests:
// $150,600, $30,120 and $15,060 a month.
const long = { ...base, inputTokens: 150_000 } as const;

test("a prompt past a model's price band is priced at the band", () => {
  const r = runLine({ ...long, quality: "cheapest" }, fixtureData);
  expect(r.currentCost).toBeCloseTo(150_600, 6);
  expect(r.recommendedModelId).toBe("small");
  expect(r.optimisedCost).toBeCloseTo(15_060, 6);
  // Big's own option routes half to small: 75,300 + 7,530.
  expect(r.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["small", expect.closeTo(15_060, 6)],
    ["mid", expect.closeTo(22_590, 6)],
    ["big", expect.closeTo(82_830, 6)],
  ]);
  // The math trail shows the rates used, so the formula gives the cost.
  const last = r.math[r.math.length - 1].inputs;
  expect([last["small.inputPerM"], last["small.outputPerM"]]).toEqual([1, 3]);
  // At the threshold itself the base band still applies: (100,000 × 0.2 +
  // 200 × 0.6) / 1M = $0.02012 a request, $2,012 a month.
  const at = runLine(
    { ...long, inputTokens: 100_000, quality: "cheapest" },
    fixtureData,
  );
  expect(at.optimisedCost).toBeCloseTo(2_012, 6);
});

test("a routed share past the routed model's band pays the band", () => {
  // Mid with half routed to small: 15,060 + 7,530.
  const r = runLine({ ...long, quality: "good_enough" }, fixtureData);
  expect([r.recommendedModelId, r.routedModelId]).toEqual(["mid", "small"]);
  expect(r.optimisedCost).toBeCloseTo(22_590, 6);
});

test("a current model past its price band is priced at the band, and the line says so", () => {
  const r = runLine(
    { ...long, modelId: "small", quality: "cheapest" },
    fixtureData,
  );
  expect(r.currentCost).toBeCloseTo(15_060, 6);
  expect(r.recommendedModelId).toBe("small");
  expect(r.notes).toContain(
    "Small charges its long-prompt rate for prompts over 100,000 input tokens, and this line's are 150,000, so the higher rate is used.",
  );
});

// Claude Haiku 5.5 past 100,000 tokens: $0.50 in, $2.50 out. 150,000 in and
// 800 out: (150,000 × 0.5 + 800 × 2.5) / 1M = $0.077 a request, $7,700 at
// 100,000. GPT-6 Luna (band above 272,000): (150,000 × 0.1 + 800 × 0.5) / 1M
// = $0.0154, $1,540.
test("real data: today's bill past Haiku 5.5's band is at the band rate", () => {
  const r = runLine(
    {
      ...base,
      modelId: "claude-haiku-5-5",
      task: "summarisation",
      quality: "cheapest",
      inputTokens: 150_000,
      outputTokens: 800,
    },
    engineData,
  );
  expect(r.currentCost).toBeCloseTo(7_700, 6);
  expect(r.recommendedModelId).toBe("gpt-6-luna");
  expect(r.optimisedCost).toBeCloseTo(1_540, 6);
});

test("real data: a 150,000-token summary is not moved to Haiku 5.5, five times dearer there", () => {
  const r = runLine(
    {
      ...base,
      modelId: "claude-sonnet-5-5",
      task: "summarisation",
      quality: "cheapest",
      requestsPerMonth: 10_000,
      inputTokens: 150_000,
      outputTokens: 1_000,
    },
    engineData,
  );
  // Sonnet 5.5: (150,000 × 2 + 1,000 × 10) / 1M = $0.31 a request, $3,100.
  expect(r.currentCost).toBeCloseTo(3_100, 6);
  // Luna: (150,000 × 0.1 + 1,000 × 0.5) / 1M = $0.0155, $155 a month.
  expect(r.recommendedModelId).toBe("gpt-6-luna");
  expect(r.optimisedCost).toBeCloseTo(155, 6);
  // Qwen3.5 9B ($257.50 alone) and Gemini 3.5 Flash-Lite ($475 alone) each
  // route 20% of summaries to Luna: 0.8 × 257.5 + 0.2 × 155 = 237 and
  // 0.8 × 475 + 0.2 × 155 = 411.
  expect(r.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["gpt-6-luna", expect.closeTo(155, 6)],
    ["Qwen/Qwen3.5-9B", expect.closeTo(237, 6)],
    ["gemini-3.5-flash-lite", expect.closeTo(411, 6)],
  ]);
  expect(r.notes).toEqual([]);
});

test("a prefix under the recommended model's cache minimum gets no caching and a note", () => {
  // 1,000 × 0.3 = 300 tokens: under mid's 400. Mid and the half routed to
  // small (no caching) cost what they cost with no prefix: 160 + 16 = 176.
  const line: WorkloadLine = {
    ...base,
    quality: "good_enough",
    cachedPrefixShare: 0.3,
  };
  const r = runLine(line, fixtureData);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.optimisedCost).toBeCloseTo(176, 6);
  expect(r.savings.caching).toBe(0);
  expect(r.notes).toContain(
    "Mid caches only prefixes of at least 400 tokens, and this line's repeated prefix is 300, so no caching is counted on Mid.",
  );
  // The math trail shows mid's minimum, and no cache prices or hit rate.
  const last = r.math[r.math.length - 1].inputs;
  expect(last["mid.caching"]).toBe("automatic");
  expect(Object.keys(last).filter((k) => k.startsWith("mid.cache"))).toEqual([
    "mid.cacheMinPrefixTokens",
  ]);
  expect(last["mid.cacheMinPrefixTokens"]).toBe(400);
  // No prefix, or a model with no caching: nothing to say.
  const quiet: WorkloadLine[] = [
    { ...line, cachedPrefixShare: 0 },
    { ...line, quality: "cheapest" },
  ];
  for (const l of quiet)
    expect(runLine(l, fixtureData).notes.join(" ")).not.toMatch(/prefix/);
  // With no prefix, caching is not considered: no minimum in the trail.
  const none = runLine(quiet[0], fixtureData).math.at(-1)?.inputs ?? {};
  expect(none).not.toHaveProperty("mid.cacheMinPrefixTokens");
  // A 600-token prefix clears it: the minimum and the cache prices both show.
  const cached = runLine({ ...line, cachedPrefixShare: 0.6 }, fixtureData);
  expect(cached.math.at(-1)?.inputs).toMatchObject({
    "mid.cacheMinPrefixTokens": 400,
    "mid.cacheReadPerM": 0.5,
  });
});

test("an assumed cache minimum is named as assumed", () => {
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) =>
        m.id === "mid"
          ? {
              ...m,
              caching: {
                ...m.caching,
                minPrefixTokens: 1_024,
                minPrefixAssumed: true,
              },
            }
          : m,
      ),
    },
  };
  const r = runLine(
    { ...base, quality: "good_enough", cachedPrefixShare: 0.6 },
    data,
  );
  expect(r.notes).toContain(
    "Mid caches only prefixes of at least 1,024 tokens (assumed: none is published), and this line's repeated prefix is 600, so no caching is counted on Mid.",
  );
});

test("real data: Gemini Neon gets no caching on a 480-token prefix, under its 4,096", () => {
  const r = runLine(
    {
      ...base,
      modelId: "gemini-4-neon",
      requestsPerMonth: 2_000_000,
      inputTokens: 800,
      outputTokens: 50,
      cachedPrefixShare: 0.6,
    },
    engineData,
  );
  // Uncached: 2,000,000 × (800 × 3 + 50 × 15) / 1M = 2,000,000 × $0.00315.
  expect(r.currentCost).toBeCloseTo(6_300, 6);
  expect(r.recommendedModelId).toBe("gemini-4-neon");
  expect(r.optimisedCost).toBeCloseTo(6_300, 6);
  expect(r.notes).toContain(
    "Gemini Neon caches only requests of at least 4,096 input tokens, and this line's are 800, so no caching is counted on Gemini Neon.",
  );
});

// Mid's context window is 160,000 tokens, input plus output. Lines here are
// past small's price band (100,000), so small is priced at five times base.
test("a model is never recommended or listed for requests longer than its context window", () => {
  // 159,800 + 200 = 160,000 fits: mid is 100,000 × (159,800 × 2 + 200 × 6) /
  // 1M = $32,080, half of it routed to small past its band (159,800 × 1 + 200
  // × 3 = $16,040 for all): 16,040 + 8,020.
  const fits = runLine(
    { ...base, quality: "good_enough", inputTokens: 159_800 },
    fixtureData,
  );
  expect(fits.recommendedModelId).toBe("mid");
  expect(fits.optimisedCost).toBeCloseTo(24_060, 6);
  // One more input token does not: big stays, and is the only option. Half of
  // 100,000 × (159,801 × 10 + 200 × 30) / 1M = 160,401 plus half routed to
  // small: 80,200.50 + 8,020.05.
  const r = runLine(
    { ...base, quality: "good_enough", inputTokens: 159_801 },
    fixtureData,
  );
  expect(r.recommendedModelId).toBe("big");
  expect(r.optimisedCost).toBeCloseTo(88_220.55, 6);
  expect(r.options.map((o) => o.modelId)).toEqual(["big"]);
});

test("a model is never a routing target for requests longer than its context window", () => {
  // Small without its band but with a 120,000-token window: at 130,000 + 200
  // it no longer fits, so mid, the cheapest model left, has nothing to route to.
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) =>
        m.id === "small"
          ? { ...m, longPrompt: undefined, contextWindow: 120_000 }
          : m,
      ),
    },
  };
  const line: WorkloadLine = {
    ...base,
    quality: "good_enough",
    inputTokens: 130_000,
  };
  const r = runLine(line, data);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBeNull();
  // Under the window, half goes to small.
  const under = runLine({ ...line, inputTokens: 119_800 }, data);
  expect(under.routedModelId).toBe("small");
});

test("a line whose requests do not fit today's model is not assessed", () => {
  // 170,000 + 200 = 170,200 tokens against mid's 160,000-token window.
  const r = runLine(
    { ...base, modelId: "mid", quality: "good_enough", inputTokens: 170_000 },
    fixtureData,
  );
  expect(r.unassessed).toBe(true);
  expect(r.reason).toBe(
    "No recommendation: these requests (170,200 tokens of input plus output) would not fit Mid's context window of 160,000 tokens, so this line cannot be priced.",
  );
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBeNull();
  expect([r.currentCost, r.optimisedCost, r.meterlineSaving]).toEqual([
    0, 0, 0,
  ]);
  expect(Object.values(r.savings)).toEqual([0, 0, 0, 0]);
  expect(r.options).toEqual([]);
  expect(r.math).toEqual([]);
  expect(r.notes).toEqual([]);
  // A line that fits carries no flag at all.
  expect(runLine(base, fixtureData)).not.toHaveProperty("unassessed");
});

// Mid with a cache minimum it does not publish: today's bill takes none, an
// alternative the assumed 1,024. A 600-token prefix at 2,592,000 requests:
// today (400 × 2 + 600 × 0.5 + 200 × 6) / 1M = $0.0023 a request, 5,961.60;
// as an alternative it is list, $0.0032 a request, 8,294.40.
const assumedMid: EngineData = {
  ...fixtureData,
  snapshot: {
    ...fixtureData.snapshot,
    models: fixtureData.snapshot.models.map((m) =>
      m.id === "mid"
        ? {
            ...m,
            caching: {
              ...m.caching,
              minPrefixTokens: 1_024,
              minPrefixAssumed: true,
            },
          }
        : m,
    ),
  },
};

test("keeping today's model is priced at today's bill: zero saving, never a negative one", () => {
  const r = runLine(
    {
      ...base,
      modelId: "mid",
      requestsPerMonth: 2_592_000,
      cachedPrefixShare: 0.6,
    },
    assumedMid,
  );
  // Frontier: big is the only candidate, 2,592,000 × (400 × 10 + 600 × 1 +
  // 200 × 30) / 1M = 27,475.20 with caching; mid is kept as it is.
  expect(r.currentCost).toBeCloseTo(5_961.6, 6);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.optimisedCost).toBe(r.currentCost);
  expect(r.savings).toEqual({ downgrade: 0, routing: 0, caching: 0, batch: 0 });
  expect(r.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["big", expect.closeTo(27_475.2, 6)],
  ]);
  // The downgrade step reprices nothing: same model, same switches.
  expect(r.math[1].inputs).toMatchObject({
    costBefore: r.currentCost,
    applied: "no",
    cost: r.currentCost,
  });
  expect(r.math[1].inputs).not.toHaveProperty("costIfApplied");
});

test("a lever no model in the plan offers shows no 'if applied' figure", () => {
  // Cheapest: small, which has neither caching nor batch.
  const r = runLine(
    { ...base, quality: "cheapest", cachedPrefixShare: 0.5, batchableShare: 1 },
    fixtureData,
  );
  expect(r.recommendedModelId).toBe("small");
  for (const step of r.math.filter((m) =>
    ["caching", "batch"].includes(m.step),
  ))
    expect(step.inputs, step.step).not.toHaveProperty("costIfApplied");
});

test("a kept model whose plan changes a switch is noted under the plan's reading", () => {
  // Mid's minimum worded both ways: today, its 1,000-token requests clear 400
  // and the 300-token prefix is cached, (700 × 2 + 300 × 0.5 + 200 × 6) / 1M =
  // $0.00275 a request, 7,128. With batch on, the plan is a change, read per
  // prefix: no caching, 1,296,000 × $0.0032 + 1,296,000 × $0.0032 × 0.5 =
  // 6,220.80. Big as the alternative ends at 27,604.80.
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models.map((m) =>
        m.id === "mid"
          ? { ...m, caching: { ...m.caching, minPrefixOf: "unclear" } }
          : m,
      ),
    },
  };
  const r = runLine(
    {
      ...base,
      modelId: "mid",
      requestsPerMonth: 2_592_000,
      cachedPrefixShare: 0.3,
      batchableShare: 0.5,
    },
    data,
  );
  expect(r.currentCost).toBeCloseTo(7_128, 6);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.optimisedCost).toBeCloseTo(6_220.8, 6);
  expect(r.notes).toContain(
    "Mid caches only prefixes of at least 400 tokens, and this line's repeated prefix is 300, so no caching is counted on Mid.",
  );
});

test("real data: Muse Glimmer 30B, with a 131,072-token window, is not offered for 151,000-token requests", () => {
  const r = runLine(
    {
      ...base,
      modelId: "claude-sonnet-5-5",
      task: "chat",
      quality: "cheapest",
      requestsPerMonth: 10_000,
      inputTokens: 150_000,
      outputTokens: 1_000,
    },
    engineData,
  );
  // Before the rule the options were Luna $155, Gemini 3.5 Flash-Lite $395
  // and Glimmer $443.75. Per request: Luna (150,000 × 0.1 + 1,000 × 0.5) /
  // 1M = $0.0155; Flash-Lite (150,000 × 0.3 + 1,000 × 2.5) / 1M = $0.0475;
  // Haiku 5.5 past its band (150,000 × 0.5 + 1,000 × 2.5) / 1M = $0.0775.
  // The last two route a quarter of chat to Luna: 0.75 × 475 + 0.25 × 155 =
  // 395 and 0.75 × 775 + 0.25 × 155 = 620.
  expect(r.recommendedModelId).toBe("gpt-6-luna");
  expect(r.optimisedCost).toBeCloseTo(155, 6);
  expect(r.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["gpt-6-luna", expect.closeTo(155, 6)],
    ["gemini-3.5-flash-lite", expect.closeTo(395, 6)],
    ["claude-haiku-5-5", expect.closeTo(620, 6)],
  ]);
});

test("real data: Qwen3.5 9B, with a 262,144-token window, is not chosen for 301,000-token requests", () => {
  const line = {
    ...base,
    modelId: "claude-sonnet-5-5",
    task: "summarisation",
    requestsPerMonth: 10_000,
    inputTokens: 300_000,
    outputTokens: 1_000,
  } as const;
  // Without the window rule Qwen would cost (300,000 × 0.17 + 1,000 × 0.25) /
  // 1M × 10,000 = $512.50. Past their bands: GPT-6 Luna (300,000 × 0.2 +
  // 1,000 × 0.75) / 1M = $0.06075 a request, Haiku 5.5 (300,000 × 0.5 + 1,000
  // × 2.5) / 1M = $0.1525. Gemini 3.5 Flash-Lite, no band: $0.0925. The last
  // two route a fifth of summaries to Luna: 0.8 × 925 + 0.2 × 607.5 = 861.5
  // and 0.8 × 1,525 + 0.2 × 607.5 = 1,341.5.
  const cheapest = runLine({ ...line, quality: "cheapest" }, engineData);
  expect(cheapest.currentCost).toBeCloseTo(6_100, 6);
  expect(cheapest.recommendedModelId).toBe("gpt-6-luna");
  // The recommended model charges its band too, and the line says so.
  expect(cheapest.notes).toContain(
    "GPT-6 Luna charges its long-prompt rate for prompts over 272,000 input tokens, and this line's are 300,000, so the higher rate is used.",
  );
  expect(cheapest.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["gpt-6-luna", expect.closeTo(607.5, 6)],
    ["gemini-3.5-flash-lite", expect.closeTo(861.5, 6)],
    ["claude-haiku-5-5", expect.closeTo(1_341.5, 6)],
  ]);
  // Every strong model costs more, so today's model stays and a fifth goes to
  // Luna: 0.8 × 6,100 + 0.2 × 607.5.
  const good = runLine({ ...line, quality: "good_enough" }, engineData);
  expect(good.recommendedModelId).toBe("claude-sonnet-5-5");
  expect(good.routedModelId).toBe("gpt-6-luna");
  expect(good.optimisedCost).toBeCloseTo(5_001.5, 6);
});

// The reviewer's case: DeepSeek publishes no cache minimum and no lifetime.
const deepseek = {
  ...base,
  modelId: "deepseek-v4-pro",
  task: "chat",
  quality: "good_enough",
  requestsPerMonth: 1_000_000,
  inputTokens: 1_000,
  outputTokens: 200,
  cachedPrefixShare: 0.9,
} as const;

test("real data: DeepSeek-V4-Pro today caches its 900-token prefix, every request a hit", () => {
  // (100 × 1.32 + 900 × 0.044 + 200 × 3.96) / 1M = $0.0009636 a request,
  // $963.60 at peak; today averages in the off-peak hours.
  const today = 963.6 * (1 - (133 / 168) * 0.5); // $582.175
  const r = runLine(deepseek, engineData);
  expect(r.currentCost).toBeCloseTo(today, 6);
  // As an alternative, under the assumed 1,024: (1,000 × 1.32 + 200 × 3.96)
  // / 1M = $0.002112 a request.
  expect(
    costOf(
      deepseek,
      [{ modelId: "deepseek-v4-pro", share: 1 }],
      { batch: false, explicitCaching: false },
      engineData,
      CHANGE,
    ),
  ).toBeCloseTo(2_112, 6);
  // The share left on DeepSeek is today's own traffic at today's price (every
  // request a hit, so the volume does not matter): 0.75 × 582.175 = 436.63.
  // The quarter routed to Haiku 5.5, explicit caching on, 250,000 requests
  // (hit rate 1 − e^−28.9): (100 × 0.1 + 900 × 0.01 + 200 × 0.5) / 1M =
  // $0.000119 a request, 29.75. Total 466.38.
  expect(r.recommendedModelId).toBe("deepseek-v4-pro");
  expect(r.routedModelId).toBe("claude-haiku-5-5");
  expect(r.routedShare).toBe(0.25);
  expect(r.optimisedCost).toBeCloseTo(0.75 * today + 29.75, 6);
  for (const v of Object.values(r.savings)) expect(v).toBeGreaterThanOrEqual(0);
  // No step of the trail shows a cost above today's bill, and the batch step,
  // unchanged because the line has nothing batchable, shows no "if applied"
  // figure.
  for (const step of r.math)
    for (const [k, v] of Object.entries(step.inputs))
      if (/cost/i.test(k) && typeof v === "number")
        expect(v, `${step.step} ${k}`).toBeLessThanOrEqual(
          r.currentCost + 1e-9,
        );
  const batch = r.math.find((m) => m.step === "batch");
  expect(batch?.inputs).not.toHaveProperty("costIfApplied");
});

test("real data: Gemini Helium's unpublished lifetime, every request a hit today, 300 s as an alternative", () => {
  const l = {
    ...base,
    modelId: "gemini-helium",
    task: "chat",
    requestsPerMonth: 10_000,
    inputTokens: 10_000,
    outputTokens: 500,
    cachedPrefixShare: 0.6,
  } as const;
  const alone = [{ modelId: "gemini-helium", share: 1 }];
  const off = { batch: false, explicitCaching: false };
  // Today: (4,000 × 1.5 + 6,000 × 0.075 + 500 × 7.5) / 1M = $0.0102.
  expect(costOf(l, alone, off, engineData, TODAY)).toBeCloseTo(102, 6);
  // An alternative: hit rate 1 − e^−(10,000 ÷ 2,592,000 × 300); a miss pays
  // the input price, as Helium has no write premium.
  const h = 1 - Math.exp(-(10_000 / 2_592_000) * 300);
  expect(costOf(l, alone, off, engineData, CHANGE)).toBeCloseTo(
    (10_000 * (6_000 + 6_000 * (h * 0.075 + (1 - h) * 1.5) + 3_750)) / 1e6,
    6,
  );
});

test("real data: Gemini Helium's minimum, worded per request and per prefix", () => {
  // 5,000 input tokens clear 4,096; the 3,000-token prefix does not.
  const l = {
    ...base,
    modelId: "gemini-helium",
    task: "chat",
    requestsPerMonth: 1_000_000,
    inputTokens: 5_000,
    outputTokens: 500,
    cachedPrefixShare: 0.6,
  } as const;
  const alone = [{ modelId: "gemini-helium", share: 1 }];
  const off = { batch: false, explicitCaching: false };
  // Today: (2,000 × 1.5 + 3,000 × 0.075 + 500 × 7.5) / 1M = $0.006975.
  expect(costOf(l, alone, off, engineData, TODAY)).toBeCloseTo(6_975, 6);
  // An alternative: list, (5,000 × 1.5 + 500 × 7.5) / 1M = $0.01125.
  expect(costOf(l, alone, off, engineData, CHANGE)).toBeCloseTo(11_250, 6);
});

test("real data: Claude Sonnet 5.5 already batching gets cache prices on the batched half today", () => {
  const l = {
    ...base,
    modelId: "claude-sonnet-5-5",
    task: "chat",
    requestsPerMonth: 1_000_000,
    inputTokens: 2_000,
    outputTokens: 300,
    cachedPrefixShare: 0.6,
    batchableShare: 0.5,
    usesBatch: true,
    usesCaching: true,
  } as const;
  const alone = [{ modelId: "claude-sonnet-5-5", share: 1 }];
  const on = { batch: true, explicitCaching: true };
  // Cached: (800 × 2 + 1,200 × 0.1 + 300 × 10) / 1M = $0.00472; list $0.007.
  // Real-time half 500,000 × 0.00472 = 2,360. Batched half today 500,000 ×
  // 0.00472 × 0.5 = 1,180; as an alternative 500,000 × 0.007 × 0.5 = 1,750.
  expect(costOf(l, alone, on, engineData, TODAY)).toBeCloseTo(3_540, 6);
  expect(costOf(l, alone, on, engineData, CHANGE)).toBeCloseTo(4_110, 6);
  expect(runLine(l, engineData).currentCost).toBeCloseTo(3_540, 6);
});

test("real data: GPT-4o mini at 151,000 tokens a request is not assessed", () => {
  const r = runLine(
    {
      ...base,
      modelId: "gpt-4o-mini",
      task: "chat",
      inputTokens: 150_000,
      outputTokens: 1_000,
    },
    engineData,
  );
  expect(r.unassessed).toBe(true);
  expect(r.reason).toBe(
    "No recommendation: these requests (151,000 tokens of input plus output) would not fit GPT-4o mini's context window of 128,000 tokens, so this line cannot be priced.",
  );
  expect(r.notes.join(" ")).not.toMatch(/kept/);
});

test("real data: over every model's window, the line is not assessed", () => {
  const r = runLine(
    {
      ...base,
      modelId: "gpt-6.1-terra",
      task: "chat",
      inputTokens: 1_200_000,
      outputTokens: 1_000,
    },
    engineData,
  );
  expect(r.unassessed).toBe(true);
  expect(r.reason).toBe(
    "No recommendation: these requests (1,201,000 tokens of input plus output) would not fit GPT-6.1 Terra's context window of 1,050,000 tokens, so this line cannot be priced.",
  );
});

test("real data: GPT-6.3 Astra's 922,000-token input cap makes 950,000 not fit", () => {
  const r = runLine(
    {
      ...base,
      modelId: "gpt-6.3-astra",
      task: "chat",
      inputTokens: 950_000,
      outputTokens: 1_000,
    },
    engineData,
  );
  expect(r.unassessed).toBe(true);
  expect(r.reason).toBe(
    "No recommendation: these requests (950,000 input tokens) would not fit GPT-6.3 Astra's maximum input of 922,000 tokens, so this line cannot be priced.",
  );
});

test("real data: an input limit counts input alone, so 1,048,000 in and 1,000 out fit Gemini 3.5 Flash-Lite", () => {
  const line = {
    ...base,
    modelId: "gemini-3.5-flash-lite",
    task: "chat",
    inputTokens: 1_048_000,
    outputTokens: 1_000,
  } as const;
  expect(runLine(line, engineData).unassessed).toBeUndefined();
  // 1,048,577 input tokens do not.
  const over = runLine({ ...line, inputTokens: 1_048_577 }, engineData);
  expect(over.reason).toBe(
    "No recommendation: these requests (1,048,577 input tokens) would not fit Gemini 3.5 Flash-Lite's input limit of 1,048,576 tokens, so this line cannot be priced.",
  );
});

test("real data: when no other model can take the requests, the reason says so", () => {
  // 1,049,000 + 1,000 fits Terra's 1,050,000 exactly; every other model's
  // window or input limit is smaller.
  const r = runLine(
    {
      ...base,
      modelId: "gpt-6.1-terra",
      task: "chat",
      inputTokens: 1_049_000,
      outputTokens: 1_000,
    },
    engineData,
  );
  expect(r.unassessed).toBeUndefined();
  expect(r.recommendedModelId).toBe("gpt-6.1-terra");
  expect(r.options).toEqual([]);
  expect(r.reason).toBe(
    "Keep GPT-6.1 Terra: every model rated top tier for chat is ruled out for requests this long by its context window or input limit; no other lever shows a saving at the cautious prices used for changes.",
  );
  // Terra's rating stays, without "kept because no model … costs less",
  // which the reason contradicts; then Terra's price band.
  expect(r.notes).toEqual([
    "GPT-6.1 Terra is rated strong for chat, below the top tier this line asks for.",
    "GPT-6.1 Terra charges its long-prompt rate for prompts over 272,000 input tokens, and this line's are 1,049,000, so the higher rate is used.",
  ]);
});

test("a share routed to today's model is priced at today's reading", () => {
  // Mid is today's model, its cache lifetime unpublished; big has no caching
  // or batch, and small is gone, so mid is the routing target of big's run.
  // Big's option sends half its 8,640 requests to mid. That half stays on
  // today's model with today's switches, so it takes today's reading at its
  // own volume, every request a hit as mid's lifetime is unpublished:
  // 4,320 × (500 × 2 + 500 × 0.5 + 200 × 6) / 1M = 10.584, today's price a
  // request. The today reading of a smaller volume never costs less a
  // request than today (priceOf throws if it would), so this half shows no
  // saving of its own over today's bill: only the half moved to big can
  // save. Fewer real requests may hit mid's cache less often; design point
  // 23 bounds what that can overstate.
  // Big's half: 4,320 × (1,000 × 10 + 200 × 30) / 1M = 69.12.
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      ...fixtureData.snapshot,
      models: fixtureData.snapshot.models
        .filter((m) => m.id !== "small")
        .map(
          (m): ModelPrice =>
            m.id === "big"
              ? { ...m, caching: { kind: "none" }, batchDiscount: null }
              : { ...m, caching: { ...m.caching, ttlAssumed: true } },
        ),
    },
  };
  const r = runLine(
    {
      ...base,
      modelId: "mid",
      quality: "good_enough",
      requestsPerMonth: 8_640,
      cachedPrefixShare: 0.5,
    },
    data,
  );
  // Today, mid: 8,640 × $0.00245 = 21.168, and it is kept.
  expect(r.currentCost).toBeCloseTo(21.168, 6);
  expect(r.recommendedModelId).toBe("mid");
  expect(r.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["mid", expect.closeTo(21.168, 6)],
    ["big", expect.closeTo(69.12 + 10.584, 6)],
  ]);
});

test("a long prompt on a model with no price band gets no long-prompt note", () => {
  const r = runLine(long, fixtureData);
  expect(r.notes.join(" ")).not.toMatch(/100,000|base rate/);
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
    "Keep Big: no model rated top tier for classification or extraction costs less; with caching, this line costs 79% less.",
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

test("ties go to the current model, then its provider, then the snapshot's order", () => {
  const twin = (id: string, provider: ModelPrice["provider"]) => ({
    ...fixtureMid,
    id,
    name: id,
    provider,
  });
  // a-twin is listed before mid, but mid is the current model.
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
  // z-same is listed before mid; a-other is another provider's.
  expect(r2.recommendedModelId).toBe("z-same");
  expect(r2.options.map((o) => o.modelId)).toEqual([
    "z-same",
    "mid",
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
    "We have not rated Old for classification or extraction; it was kept because no rated model that meets the requirement costs less.",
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
    ["mid", "Keep this model and apply the other changes."],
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

// small2: dearer than small at list ($0.0004 vs $0.00032 a request) but half
// price batched ($0.0002), so it ends cheaper on a fully batchable line.
const small2 = model("small2", {
  inputPerM: 0.25,
  outputPerM: 0.75,
  batchDiscount: 0.5,
});
const withSmall2 = withModels([], [small2], tiersFor("small2", "C"));
// A legacy current model at small2's prices: never a candidate or a target.
const oldBatch = model("old", {
  name: "Old",
  role: "legacy",
  inputPerM: 0.25,
  outputPerM: 0.75,
  batchDiscount: 0.5,
});
const withOld = withModels([], [oldBatch], []);

test("the routing target is the rated model cheapest after every lever", () => {
  // Alone, after all levers: big 800, mid 160, small 32, small2 20.
  const r = runLine(
    { ...base, quality: "good_enough", batchableShare: 1 },
    withSmall2,
  );
  expect(r.recommendedModelId).toBe("mid");
  expect(r.routedModelId).toBe("small2");
  expect(r.routedShare).toBe(0.5);
  expect(r.currentCost).toBeCloseTo(1_600, 6);
  // 1600 → mid 320 → half to small2 180 → both halves batched 80 + 10 = 90.
  expect(r.optimisedCost).toBeCloseTo(90, 6);
  expect(r.savings).toEqual({
    downgrade: expect.closeTo(1_280, 6),
    routing: expect.closeTo(140, 6),
    caching: 0,
    batch: expect.closeTo(90, 6),
  });
  expect(r.costEntering).toEqual({
    downgrade: expect.closeTo(1_600, 6),
    routing: expect.closeTo(320, 6),
    caching: expect.closeTo(180, 6),
    batch: expect.closeTo(180, 6),
  });
  expect(r.options.map((o) => [o.modelId, o.monthlyCost])).toEqual([
    ["mid", expect.closeTo(90, 6)],
    ["big", expect.closeTo(410, 6)],
  ]);
});

test("routing that helps at its step but not by the end is dropped", () => {
  // Without routing: 40 → batch 20. With: 40 → 36 at the step → batch 26.
  const r = runLine(
    { ...base, modelId: "old", quality: "good_enough", batchableShare: 1 },
    withOld,
  );
  expect(r.recommendedModelId).toBe("old");
  expect(r.routedModelId).toBeNull();
  expect(r.routedShare).toBe(0);
  expect(r.savings.routing).toBe(0);
  expect(r.currentCost).toBeCloseTo(40, 6);
  expect(r.optimisedCost).toBeCloseTo(20, 6);
  expect(r.savings.batch).toBeCloseTo(20, 6);
  expect(r.math.map((s) => s.step)).toEqual([
    "baseline",
    "downgrade",
    "routing",
    "caching",
    "batch",
    "meterline",
  ]);
  expect(r.math[2].inputs).toMatchObject({
    "small.share": 0.5,
    costBefore: expect.closeTo(40, 6),
    costIfApplied: expect.closeTo(36, 6),
    applied: "no",
    cost: expect.closeTo(40, 6),
    finalCostWithRouting: expect.closeTo(26, 6),
    finalCostWithoutRouting: expect.closeTo(20, 6),
  });
});

test("quality 'cheapest' never routes", () => {
  const lines: [WorkloadLine, EngineData, string][] = [
    [{ ...base, quality: "cheapest" }, fixtureData, "small"],
    [{ ...base, quality: "cheapest", batchableShare: 1 }, withSmall2, "small2"],
    [
      { ...base, modelId: "old", quality: "cheapest", batchableShare: 1 },
      withOld,
      "old",
    ],
  ];
  for (const [line, data, rec] of lines) {
    const r = runLine(line, data);
    expect(r.recommendedModelId).toBe(rec);
    expect(r.routedModelId).toBeNull();
  }
});

test("routing that costs more before batch is named, not blamed on the switch", () => {
  // Lite (B, $0.0005, no batch) routes to Bulk (C, $0.0006, $0.0003 batched):
  // 1600 → 50 → 55 at the routing step → batch 25 + 15 = 40.
  const lite = model("lite", { name: "Lite", inputPerM: 0.2, outputPerM: 1.5 });
  const bulk = model("bulk", {
    name: "Bulk",
    inputPerM: 0.3,
    outputPerM: 1.5,
    batchDiscount: 0.5,
  });
  const r = runLine(
    { ...base, quality: "good_enough", batchableShare: 1 },
    withModels(
      [],
      [lite, bulk],
      [...tiersFor("lite", "B"), ...tiersFor("bulk", "C")],
    ),
  );
  expect(r.recommendedModelId).toBe("lite");
  expect(r.routedModelId).toBe("bulk");
  expect(r.optimisedCost).toBeCloseTo(40, 6);
  expect(r.savings).toEqual({
    downgrade: expect.closeTo(1_550, 6),
    routing: 0,
    caching: 0,
    batch: expect.closeTo(10, 6),
  });
  expect(r.notes).toContain(
    "Routing the easy share to Bulk costs more before the other levers, and pays off through batch.",
  );
  expect(r.notes.join(" ")).not.toMatch(/costs more than Big/);
  expect(r.reason).toContain("with the model switch, routing, and batch");
});

test("a routed run that only ties the run without routing is not kept", () => {
  // twinB (B) and twinC (C) both cost $0.000175 a request with no caching or
  // batch: 17.5 a month alone, and 8.75 + 8.75 = 17.5 routed half to twinC.
  // twinC is the target: cheapest alone, winning the tie with twinB on the
  // current model's provider. Then a tie within tolerance (6.25e-12 cheaper).
  for (const twinCInput of [0.125, 0.125 * (1 - 1e-12)]) {
    const data = withModels(
      [],
      [
        model("twinB", {
          provider: "anthropic",
          inputPerM: 0.125,
          outputPerM: 0.25,
        }),
        model("twinC", {
          provider: "openai",
          inputPerM: twinCInput,
          outputPerM: 0.25,
        }),
      ],
      [...tiersFor("twinB", "B"), ...tiersFor("twinC", "C")],
    );
    const r = runLine({ ...base, quality: "good_enough" }, data);
    expect(r.recommendedModelId).toBe("twinB");
    expect(r.routedModelId).toBeNull();
    expect(r.optimisedCost).toBeCloseTo(17.5, 6);
    expect(r.math[2].inputs).toMatchObject({
      "twinC.share": 0.5,
      applied: "no",
      finalCostWithRouting: expect.closeTo(17.5, 6),
      finalCostWithoutRouting: expect.closeTo(17.5, 6),
    });
  }
});

// The math trail never shows an assumed cache lifetime as if today's bill used
// it: today's reading counts every request as a cache hit where none is
// published, so its lifetime row says "not published"; a change shows the
// 300 s it assumes. Prices are untouched.
test("an assumed cache lifetime shows as not published for today's reading and 300 s for a change", () => {
  const on = (modelId: string) =>
    runLine(
      {
        ...base,
        modelId,
        task: "code",
        quality: "good_enough",
        requestsPerMonth: 2_000_000,
        inputTokens: 5_000,
        outputTokens: 50,
        cachedPrefixShare: 0.9,
      },
      engineData,
    );
  const neon = on("gemini-4-neon");
  const [today] = neon.math;
  expect(today.inputs["gemini-4-neon.cacheTtlSeconds"]).toBe("not published");
  expect(today.inputs["gemini-4-neon.cacheHitRate"]).toBe(1);
  // Switching caching on is a change, on the same model.
  const mistral = on("mistral-large-4-0");
  const caching = mistral.math.find((s) => s.step === "caching");
  expect(caching?.inputs["mistral-large-4-0.cacheTtlSeconds"]).toBe(300);
});

test("the formulas say when the cache minimum and batched caching apply, consistently", () => {
  const r = runLine({ ...base, cachedPrefixShare: 0.5 }, fixtureData);
  const text = r.math.map((s) => s.formula).join("\n");
  expect(text).toContain(
    "no caching applies to a prefix shorter than the model's minimum cacheable prefix, except on today's bill, which uses no minimum where none is published and counts the whole request where the provider words the minimum both ways",
  );
  expect(text).not.toContain("batched requests give up caching");
  expect(text).toContain(
    "Weighed before batch because, in a change, batched requests get no cache prices.",
  );
});

test("real data: of two versions at the same price and rating, the newer one is recommended", () => {
  const r = runLine(
    {
      ...base,
      modelId: "claude-opus-5-6",
      task: "agentic",
      quality: "frontier",
    },
    engineData,
  );
  expect(r.recommendedModelId).toBe("claude-sonnet-5-6");
});

describe("an older model's own newer version (real data)", () => {
  const on = (modelId: string, quality: QualityReq, task: TaskType = "code") =>
    runLine(
      {
        id: "a",
        label: "",
        modelId,
        requestsPerMonth: 12_000,
        task,
        quality,
        inputTokens: 8_000,
        outputTokens: 1_000,
        cachedPrefixShare: 0,
        batchableShare: 0,
        usesCaching: false,
        usesBatch: false,
      },
      engineData,
    );

  // Opus 5.5 and 5.6 list $4 and $20; 5.5 is rated strong for code, 5.6
  // adequate.
  it("is suggested when nothing that meets the requirement costs less, the higher-rated of two at one cost", () => {
    const r = on("claude-opus-4-8", "frontier");
    expect(r.recommendedModelId).toBe("claude-opus-5-5");
    expect(r.newerVersion).toBe(true);
    // 12,000 × (8,000 × $5 + 1,000 × $25) and the same at $4 and $20.
    expect(r.currentCost).toBeCloseTo(780, 6);
    expect(r.optimisedCost).toBeCloseTo(624, 6);
    expect(r.options[0]?.modelId).toBe("claude-opus-5-5");
    expect(r.reason).toBe(
      "Switch from Claude Opus 4.8 to Claude Opus 5.5, its newer version, which costs less here: we rate it strong for code generation, below the top tier this line asks for, but have not rated Claude Opus 4.8 at all; with the model switch, this line costs 20% less.",
    );
  });

  // All batched, today $780 in real time. GPT-6.3 Astra, top tier for code,
  // is 12,000 × (8,000 × $8 + 1,000 × $40) / 1M ÷ 2 = $624, under today's
  // bill, so the rating asked for is not given up: Opus 4.8 is batched at
  // $390, and Opus 5.5 at $312 is only named.
  it("is only named when a model that meets the requirement costs less than today", () => {
    const r = runLine(
      {
        ...base,
        modelId: "claude-opus-4-8",
        task: "code",
        requestsPerMonth: 12_000,
        inputTokens: 8_000,
        outputTokens: 1_000,
        batchableShare: 1,
      },
      engineData,
    );
    expect(r.newerVersion).toBeUndefined();
    expect(r.recommendedModelId).toBe("claude-opus-4-8");
    expect(r.optimisedCost).toBeCloseTo(390, 6);
    expect(r.notes).toContain(
      "Claude Opus 5.5, the newer version of Claude Opus 4.8, would cost $312 a month, but we rate it strong for code generation, below the top tier this line asks for.",
    );
  });

  // RAG, 8,000 in, 500 out, all batched. Sonnet 5.6 batched at list:
  // 100,000 × (8,000 × $2 + 500 × $10) / 1M ÷ 2 = $1,050.
  it("is named, not recommended, for Claude Sonnet 4.5 on frontier RAG", () => {
    const r = runLine(
      {
        ...base,
        modelId: "claude-sonnet-4-5-20250929",
        task: "rag",
        inputTokens: 8_000,
        outputTokens: 500,
        cachedPrefixShare: 0.6,
        batchableShare: 1,
      },
      engineData,
    );
    expect(r.recommendedModelId).not.toBe("claude-sonnet-5-6");
    expect(r.newerVersion).toBeUndefined();
    expect(r.notes).toContain(
      "Claude Sonnet 5.6, the newer version of Claude Sonnet 4.5, would cost $1,050 a month, but we rate it adequate for RAG or Q&A, below the top tier this line asks for.",
    );
  });

  // 20,000 × (6,000 × $5 + 800 × $25) / 1M = $1,000 today. The only top-tier
  // model, Astra, is 20,000 × (6,000 × $8 + 800 × $40) / 1M = $1,600.
  it("is recommended when every model that meets the requirement costs more than today", () => {
    const r = runLine(
      {
        ...base,
        modelId: "claude-opus-4-8",
        task: "code",
        requestsPerMonth: 20_000,
        inputTokens: 6_000,
        outputTokens: 800,
      },
      engineData,
    );
    expect(r.recommendedModelId).toBe("claude-opus-5-5");
    expect(r.newerVersion).toBe(true);
    expect(r.optimisedCost).toBeCloseTo(800, 6);
    expect(r.notes.join(" ")).not.toContain("the newer version of");
  });

  // Neon is top tier for chat at $3,900, under today's $7,000; GPT-6.2 Sol is
  // 100,000 × (8,000 × $2 + 1,000 × $10) / 1M = $2,600 but not top tier.
  it("is named when the line switches to a model that meets the requirement", () => {
    const r = runLine(
      {
        ...base,
        modelId: "gpt-5.6-sol",
        task: "chat",
        inputTokens: 8_000,
        outputTokens: 1_000,
      },
      engineData,
    );
    expect(r.recommendedModelId).toBe("gemini-4-neon");
    expect(r.optimisedCost).toBeCloseTo(3_900, 6);
    expect(r.notes).toContain(
      "GPT-6.2 Sol, the newer version of GPT-5.6 Sol, would cost $2,600 a month, but we rate it strong for chat, below the top tier this line asks for.",
    );
  });

  it("gives way to a cheaper model that meets the requirement", () => {
    const r = on("claude-opus-4-8", "good_enough");
    expect(r.newerVersion).toBeUndefined();
    expect(r.optimisedCost).toBeLessThan(624);
  });

  it(
    "never applies to a rated model, a dearer version, or another family",
    { timeout: 60_000 },
    () => {
      for (const m of engineData.snapshot.models)
        for (const task of TASKS)
          for (const quality of QUALITIES) {
            const r = on(m.id, quality, task);
            if (!r.newerVersion) continue;
            const to = engineData.snapshot.models.find(
              (x) => x.id === r.recommendedModelId,
            );
            expect(["legacy", "other"], m.id).toContain(m.role);
            expect(to?.provider, m.id).toBe(m.provider);
            expect(to?.inputPerM, m.id).toBeLessThanOrEqual(m.inputPerM);
            expect(to?.outputPerM, m.id).toBeLessThanOrEqual(m.outputPerM);
            expect(r.optimisedCost, m.id).toBeLessThan(r.currentCost);
          }
    },
  );
});

// Where a provider leaves a cache rule open, a model that follows the same
// rule is read the same way as today's.
describe("the recommendation is read as today's model is (real data)", () => {
  const real = (patch: Partial<WorkloadLine>) =>
    runLine({ ...base, quality: "frontier", ...patch }, engineData);

  it("moves Claude Opus 5 to the cheaper Opus 5.6", () => {
    // Batched, cached: (2,000 × $5 + 18,000 × $0.50 + 500 × $25) / 1M ÷ 2 =
    // $0.01575 a request; Opus 5.6 at $4, $0.20 and $20 is $0.0108.
    const r = real({
      modelId: "claude-opus-5",
      task: "summarisation",
      inputTokens: 20_000,
      outputTokens: 500,
      cachedPrefixShare: 0.9,
      batchableShare: 1,
      usesCaching: true,
      usesBatch: true,
    });
    expect(r.currentCost).toBeCloseTo(1_575, 0);
    expect(r.recommendedModelId).toBe("claude-opus-5-6");
    // Rated for the requirement itself, not only as a newer version.
    expect(r.newerVersion).toBeUndefined();
    expect(r.optimisedCost).toBeCloseTo(1_080, 0);
  });

  it("moves Gemini Carbon to Neon", () => {
    // Every request a hit on both: (3,000 × $4 + 57,000 × $0.20 + 800 × $20)
    // / 1M = $0.0394, ×3,000 = $118.20; Neon $3, $0.15, $15 is $88.65.
    const r = real({
      modelId: "gemini-4-carbon",
      task: "rag",
      requestsPerMonth: 3_000,
      inputTokens: 60_000,
      outputTokens: 800,
      cachedPrefixShare: 0.95,
    });
    expect(r.currentCost).toBeCloseTo(118.2, 6);
    expect(r.recommendedModelId).toBe("gemini-4-neon");
    expect(r.optimisedCost).toBeCloseTo(88.65, 6);
  });

  it("moves DeepSeek-V4-Pro to V4.1-Flash", () => {
    // A 900-token prefix, every request a hit and no minimum on both, on
    // 1,000,000 requests. Flash: (100 × $0.30 + 900 × $0.006 + 200 × $1.20)
    // / 1M = $275.40 against Pro's $963.60, both × the off-peak factor.
    const r = real({
      modelId: "deepseek-v4-pro",
      task: "agentic",
      quality: "good_enough",
      requestsPerMonth: 1_000_000,
      inputTokens: 1_000,
      outputTokens: 200,
      cachedPrefixShare: 0.9,
    });
    expect(r.recommendedModelId).toBe("deepseek-flash");
    expect(r.optimisedCost).toBeCloseTo(275.4 * (1 - (133 / 168) * 0.5), 6);
  });
});

describe("a batch in use can give way to caching (real data)", () => {
  // Haiku 5.5, 3,000 in (2,700 repeated) and 20 out, 10,000,000 requests, all
  // able to wait. Batched: (3,000 × $0.10 + 20 × $0.50) / 1M ÷ 2 =
  // $0.000155, $1,550. Cached in real time, nearly every request a hit:
  // (300 × $0.10 + 2,700 × $0.01 + 20 × $0.50) / 1M = $0.000067, $670.
  const line: WorkloadLine = {
    ...base,
    modelId: "claude-haiku-5-5",
    quality: "cheapest",
    requestsPerMonth: 10_000_000,
    inputTokens: 3_000,
    outputTokens: 20,
    cachedPrefixShare: 0.9,
    batchableShare: 1,
    usesBatch: true,
  };
  const plain =
    "This plan stops the batch you run today: with caching on, sending these requests in real time costs less than batching them without it.";
  // Where the recommended model gets cache prices in a batch too.
  const keep = (provider: string) =>
    `Turn caching on, keep your batch, and check its cache hits. ${provider} says cache prices also apply inside a batch but does not guarantee the hits. This figure is what these requests cost with caching in real time, so if the hits are poor, send them that way instead.`;

  it("prices caching in real time and says to keep the batch", () => {
    const r = runEngine({ lines: [line] }, engineData);
    const [on] = r.lines;
    const off = runLine({ ...line, usesBatch: false }, engineData);
    expect(on.currentCost).toBeCloseTo(1_550, 6);
    expect(on.optimisedCost).toBeCloseTo(off.optimisedCost, 6);
    expect(on.optimisedCost).toBeCloseTo(670, 0);
    expect(r.grade.letter).not.toBe("A");
    expect(on.notes).toContain(keep("Anthropic"));
    expect(on.notes).not.toContain(plain);
    expect(on.reason).toContain("with caching,");
    expect(on.reason).not.toContain("in place of batch");
    expect(off.notes.join(" ")).not.toContain("keep your batch");
  });

  it("names the provider of the recommended model, not today's", () => {
    // Gemini 3 Flash Preview batched today, moved to GPT-6 Luna.
    const r = runLine(
      {
        ...line,
        modelId: "gemini-3-flash-preview",
        requestsPerMonth: 1_000_000,
        inputTokens: 10_000,
        outputTokens: 50,
      },
      engineData,
    );
    expect(r.recommendedModelId).toBe("gpt-6-luna");
    // Luna caches by itself: there is nothing to turn on.
    expect(r.notes).toContain(
      "Keep your batch and check its cache hits: GPT-6 Luna caches repeated text automatically. OpenAI says cache prices also apply inside a batch but does not guarantee the hits. This figure is what these requests cost with caching in real time, so if the hits are poor, send them that way instead.",
    );
    expect(r.notes.join(" ")).not.toContain("Turn caching on");
  });

  it("never names the provider of a routed share", () => {
    const r = runLine(
      {
        ...base,
        modelId: "gpt-4.1",
        task: "rag",
        quality: "good_enough",
        requestsPerMonth: 80_000,
        inputTokens: 5_000,
        outputTokens: 200,
        cachedPrefixShare: 0.9,
        batchableShare: 0.2,
        usesBatch: true,
      },
      engineData,
    );
    expect(r.notes.join(" ")).not.toContain("Google");
  });

  // Big: batched, $0.008 a request. Cached in real time with a share p of
  // 1,000 tokens repeated, every request a hit: $0.016 − p × $0.009.
  const big = (p: number) =>
    runLine(
      {
        ...base,
        cachedPrefixShare: p,
        batchableShare: 1,
        usesBatch: true,
        requestsPerMonth: 10_000_000,
      },
      fixtureData,
    );

  it("says only that the batch stops where no combined price is documented", () => {
    // p = 0.95: $0.00745, 6.9% under the batch.
    const r = big(0.95);
    expect(r.notes).toContain(plain);
    expect(r.reason).toContain("caching in place of batch");
  });

  it("leaves a batch alone for a gain under 5% of the cost", () => {
    // p = 0.9: $0.0079, only 1.25% under.
    const r = big(0.9);
    expect(r.notes).not.toContain(plain);
    expect(r.optimisedCost).toBe(r.currentCost);
  });

  it("says a model with no batch API would run in real time", () => {
    const r = runLine(
      {
        ...base,
        modelId: "magistral-small-2509",
        task: "agentic",
        quality: "good_enough",
        requestsPerMonth: 495_030,
        inputTokens: 351,
        outputTokens: 339,
        cachedPrefixShare: 0.6,
        batchableShare: 0.2,
        usesCaching: true,
        usesBatch: true,
      },
      engineData,
    );
    expect(r.recommendedModelId).toBe("deepseek-flash");
    expect(r.notes).toContain(
      "DeepSeek-V4.1-Flash has no batch API, so these requests would run in real time.",
    );
  });

  it("ignores a switch today's model does not offer", () => {
    const stored = runLine(
      {
        ...base,
        modelId: "moonshotai/Kimi-K3.1-Pro",
        quality: "cheapest",
        cachedPrefixShare: 0.5,
        batchableShare: 1,
        usesBatch: true,
        usesCaching: true,
      },
      engineData,
    );
    expect(stored.notes.join(" ")).not.toContain("batch");
    expect(stored.math[0].inputs.batch).toBe("off");
    expect(stored.math[0].inputs.explicitCaching).toBe("off");
  });

  it("keeps the batch where it is the cheaper of the two", () => {
    // No repeated prompt: batching is the only discount.
    const r = runLine({ ...line, cachedPrefixShare: 0 }, engineData);
    expect(r.notes.join(" ")).not.toContain("stops the batch");
    expect(r.math.at(-1)?.inputs.batch).toBe("on");
  });
});

test("real data: retirement, shutdown and price changes are line cautions, not pricing notes", () => {
  const on = (modelId: string) =>
    runLine({ ...base, modelId, quality: "cheapest" }, engineData);
  const retired = on("gemini-2.5-pro");
  expect(retired.notes).toContain(
    "Google has retired Gemini 2.5 Pro: requests to it go to Gemini 3.8 Flash and are billed at its price.",
  );
  expect(retired.notes).toContain(
    "Google doubles the price of Gemini 2.5 Pro on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.",
  );
  expect(retired.priceNotes.join(" ")).not.toMatch(/retired|doubles/);
  const deepseek = on("deepseek-v4-flash");
  expect(deepseek.notes.join(" ")).toContain("DeepSeek has retired");
  // Claude Opus 4.1's minimum is published: its note no longer says otherwise.
  const opus = engineData.snapshot.models.find(
    (m) => m.id === "claude-opus-4-1-20250805",
  );
  expect(opus?.note).not.toContain("no longer gives");
  expect(opus?.caching.minPrefixTokens).toBe(1_024);
});

// DeepSeek is half price for 133 of the week's 168 hours, so evenly spread
// traffic pays 1 − 133/168 × 0.5 = 0.60417 of the peak price today.
test("real data: today's DeepSeek bill averages the off-peak hours", () => {
  // 20,000 in (19,000 repeated), 20 out: (1,000 × $0.30 + 19,000 × $0.006 +
  // 20 × $1.20) / 1M = $0.000438, × 2,000,000 = $876 at peak; × 0.60417 =
  // $529.25. GPT-6 Luna at (1,000 × $0.10 + 19,000 × $0.01 + 20 × $0.50) /
  // 1M = $0.0003, $600, is no saving.
  const r = runLine(
    {
      ...base,
      modelId: "deepseek-flash",
      task: "chat",
      quality: "cheapest",
      requestsPerMonth: 2_000_000,
      inputTokens: 20_000,
      outputTokens: 20,
      cachedPrefixShare: 0.95,
    },
    engineData,
  );
  expect(r.currentCost).toBeCloseTo(529.25, 2);
  expect(r.recommendedModelId).not.toBe("gpt-6-luna");
  expect(r.math[0].inputs["deepseek-flash.offPeakFactor"]).toBeCloseTo(
    1 - (133 / 168) * 0.5,
    12,
  );
});

test("real data: cache hits inside a Gemini 3 Flash Preview batch are not halved", () => {
  // All batched, 10,000 in (9,000 cached), 50 out: 1,000 × $0.25 + 9,000 ×
  // $0.05 (the same price as outside a batch) + 50 × $1.50 = $775 per 1M
  // requests.
  const r = runLine(
    {
      ...base,
      modelId: "gemini-3-flash-preview",
      quality: "cheapest",
      requestsPerMonth: 1_000_000,
      inputTokens: 10_000,
      outputTokens: 50,
      cachedPrefixShare: 0.9,
      batchableShare: 1,
      usesBatch: true,
    },
    engineData,
  );
  expect(r.currentCost).toBeCloseTo(775, 6);
  const full = engineData.snapshot.models.filter(
    (m) => m.caching.withBatch === "cache_full_price",
  );
  expect(full.map((m) => m.id).sort()).toEqual([
    "gemini-2.5-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.1-pro-preview",
  ]);
});

// Both batched and real-time requests share Sonnet 5.5's cache today, so all
// 10,000 count: 1 − e^−(10,000 ÷ 2,592,000 × 300) = 68.57%. A request is
// (2,000 × $2 + 8,000 × (0.6857 × $0.10 + 0.3143 × $2.50) + 500 × $10) / 1M
// = $0.015834; half are batched at half price: $118.76.
test("real data: the printed hit rate comes from the requests shown", () => {
  const r = runLine(
    {
      ...base,
      modelId: "claude-sonnet-5-5",
      task: "code",
      requestsPerMonth: 10_000,
      inputTokens: 10_000,
      outputTokens: 500,
      cachedPrefixShare: 0.8,
      batchableShare: 0.5,
      usesCaching: true,
      usesBatch: true,
    },
    engineData,
  );
  const today = r.math[0].inputs;
  expect(today["claude-sonnet-5-5.requestsSharingCache"]).toBe(10_000);
  expect(today["claude-sonnet-5-5.cacheHitRate"]).toBeCloseTo(0.6857, 4);
  expect(r.currentCost).toBeCloseTo(118.76, 2);
});

test("a saving of nearly everything, or nearly nothing, never reads as 100% or 0%", () => {
  const reason = (bigPrice: number, smallPrice: number) =>
    runLine(
      { ...base, quality: "cheapest" },
      {
        ...fixtureData,
        snapshot: {
          id: "two",
          models: [
            model("big", { inputPerM: bigPrice, outputPerM: bigPrice }),
            model("small", { inputPerM: smallPrice, outputPerM: smallPrice }),
          ],
        },
      },
    ).reason;
  expect(reason(1_000, 1)).toContain("this line costs over 99% less");
  expect(reason(1, 0.999)).toContain("this line costs under 1% less");
});

test("caching switched on where writes cost more than they save: today stays at list, with a warning", () => {
  // Big: writes $12.50 against $10 input; 100 requests a month and a 300 s
  // lifetime almost never hit.
  const note =
    "At this volume prompt caching on Big may cost more than it saves. Check your cache hit rate.";
  const line: WorkloadLine = {
    ...base,
    requestsPerMonth: 100,
    cachedPrefixShare: 0.9,
    usesCaching: true,
  };
  const r = runLine(line, fixtureData);
  // List: 100 × (1,000 × $10 + 200 × $30) / 1M = $1.60.
  expect(r.currentCost).toBeCloseTo(1.6, 6);
  expect(r.notes).toContain(note);
  expect(
    runLine({ ...line, usesCaching: false }, fixtureData).notes,
  ).not.toContain(note);
  expect(
    runLine({ ...line, requestsPerMonth: 100_000 }, fixtureData).notes,
  ).not.toContain(note);
});

// On an exact tie today's model wins, unless its provider is ending it.
describe("a cost tie with a model that is ending", () => {
  // RAG, 8,000 in (4,800 repeated), 500 out, all batched. Kept and batched,
  // Sonnet 4.5 is 100,000 × (8,000 × $3 + 500 × $15) / 1M ÷ 2 = $1,575, and
  // so is Gemini Neon at the same list prices.
  it("goes to the model that meets the requirement, and says why", () => {
    const r = runLine(
      {
        ...base,
        modelId: "claude-sonnet-4-5-20250929",
        task: "rag",
        inputTokens: 8_000,
        outputTokens: 500,
        cachedPrefixShare: 0.6,
        batchableShare: 1,
      },
      engineData,
    );
    expect(r.recommendedModelId).toBe("gemini-4-neon");
    expect(r.optimisedCost).toBeCloseTo(1_575, 6);
    expect(r.reason).toBe(
      "Switch from Claude Sonnet 4.5 to Gemini Neon, rated top tier for RAG or Q&A, which meets the requirement; with the model switch and batch, this line costs 50% less. Keeping Claude Sonnet 4.5 would cost the same, but its provider has retired it.",
    );
    expect(r.notes).toContain(
      "Claude Sonnet 5.6, the newer version of Claude Sonnet 4.5, would cost $1,050 a month, but we rate it adequate for RAG or Q&A, below the top tier this line asks for.",
    );
  });

  // Big has a shutdown date; Twin is the same model at the same prices.
  const [big] = fixtureData.snapshot.models;
  const twins = (ending: boolean): EngineData => ({
    ...fixtureData,
    snapshot: {
      id: "twins",
      models: [
        { ...big, ...(ending ? { retiresOn: "2027-01-14" } : {}) },
        { ...big, id: "twin", name: "Twin" },
      ],
    },
    tiers: [...fixtureData.tiers, ...tiersFor("twin", "A")],
  });

  it("switches at the same cost without claiming a saving", () => {
    const r = runLine(base, twins(true));
    expect(r.recommendedModelId).toBe("twin");
    expect(r.optimisedCost).toBe(r.currentCost);
    expect(Object.values(r.savings)).toEqual([0, 0, 0, 0]);
    expect(r.reason).toBe(
      "Switch from Big to Twin, rated top tier for classification or extraction, which meets the requirement; it costs the same as keeping Big, but Big shuts down on 2027-01-14.",
    );
    expect(r.options.map((o) => o.modelId)).toEqual(["twin", "big"]);
    expect(r.options[1]?.tradeOff).toBe(
      "No other change lowers its cost, and this model is ending.",
    );
  });

  it("stays with a model that is not ending", () => {
    expect(runLine(base, twins(false)).recommendedModelId).toBe("big");
  });
});
