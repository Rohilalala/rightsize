import { expect, test } from "vitest";
import type { EngineData, ModelPrice } from "@/data/types";
import { cacheHitRate, costOf } from "@/engine/cost";
import { fixtureData } from "@/engine/fixture";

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
const all = (id: string) => [{ modelId: id, share: 1 }];
const off = { batch: false, explicitCaching: false };

test("baseline cost from list prices", () =>
  expect(costOf(base, all("big"), off, fixtureData, "alternative")).toBeCloseTo(
    1600,
    6,
  ));

test("hit rate: none at zero volume, 63% at one request per lifetime, ~100% at high volume", () => {
  expect(cacheHitRate(0, 300)).toBe(0);
  expect(cacheHitRate(8_640, 300)).toBeCloseTo(0.632, 3);
  expect(cacheHitRate(2_592_000, 300)).toBeCloseTo(1, 6);
});

test("explicit caching at high volume", () => {
  const l = { ...base, requestsPerMonth: 2_592_000, cachedPrefixShare: 0.5 };
  expect(costOf(l, all("big"), off, fixtureData, "alternative")).toBeCloseTo(
    41_472,
    0,
  );
  expect(
    costOf(
      l,
      all("big"),
      { batch: false, explicitCaching: true },
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(29_808, 0);
});

test("batch and caching never apply to the same tokens", () => {
  const l = { ...base, cachedPrefixShare: 0.5, batchableShare: 1 };
  expect(
    costOf(
      l,
      all("big"),
      { batch: true, explicitCaching: true },
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(800, 6);
});

test("explicit caching is skipped when the write premium would cost more", () => {
  const l = { ...base, requestsPerMonth: 10, cachedPrefixShare: 0.5 };
  expect(
    costOf(
      l,
      all("big"),
      { batch: false, explicitCaching: true },
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(costOf(l, all("big"), off, fixtureData, "alternative"), 6);
});

test("automatic caching is always included", () => {
  const l = {
    ...base,
    modelId: "mid",
    requestsPerMonth: 2_592_000,
    cachedPrefixShare: 0.5,
  };
  expect(costOf(l, all("mid"), off, fixtureData, "alternative")).toBeLessThan(
    2_592 * 2 + 518.4 * 6,
  );
  // At one request per 300 s lifetime, misses (no write price) pay inputPerM.
  const h = 1 - Math.exp(-1);
  expect(
    costOf(
      { ...l, requestsPerMonth: 8_640 },
      all("mid"),
      off,
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(
    (8_640 * (1000 + 500 * (h * 0.5 + (1 - h) * 2) + 1200)) / 1e6,
    6,
  );
});

test("hit rate counts only the allocation's non-batched requests", () => {
  const l = {
    ...base,
    requestsPerMonth: 34_560,
    cachedPrefixShare: 0.5,
    batchableShare: 0.5,
  };
  const split = [
    { modelId: "big", share: 0.5 },
    { modelId: "small", share: 0.5 },
  ];
  // big: 17,280 requests, half batched, so 8,640 realtime = one per 300 s lifetime.
  const h = 1 - Math.exp(-1);
  const bigBatched = (8_640 * 16_000 * 0.5) / 1e6;
  const bigRealtime = (8_640 * (11_000 + 500 * (h * 1 + (1 - h) * 12.5))) / 1e6;
  const small = (17_280 * 320) / 1e6; // no batch pricing, no caching
  expect(
    costOf(
      l,
      split,
      { batch: true, explicitCaching: true },
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(bigBatched + bigRealtime + small, 6);
});

// 2,592,000 requests a month with a 300 s lifetime: hit rate 1 − e^−300 ≈ 1.
const busy = { ...base, requestsPerMonth: 2_592_000 };

test("automatic caching needs a prefix of at least the model's minimum", () => {
  const l = { ...busy, modelId: "mid" };
  // 1,000 × 0.39 = 390 tokens, under mid's 400: list price,
  // 2,592,000 × (1,000 × 2 + 200 × 6) / 1M = 8,294.40.
  expect(
    costOf(
      { ...l, cachedPrefixShare: 0.39 },
      all("mid"),
      off,
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(8_294.4, 6);
  // Exactly 400 is cached: (600 × 2 + 400 × 0.5 + 200 × 6) / 1M = $0.0026
  // a request, 6,739.20.
  expect(
    costOf(
      { ...l, cachedPrefixShare: 0.4 },
      all("mid"),
      off,
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(6_739.2, 6);
});

test("explicit caching needs a prefix of at least the model's minimum", () => {
  const on = { batch: false, explicitCaching: true };
  // 250 tokens, under big's 256: list, 2,592,000 × (10,000 + 6,000) / 1M.
  expect(
    costOf(
      { ...busy, cachedPrefixShare: 0.25 },
      all("big"),
      on,
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(41_472, 6);
  // 300 tokens: (700 × 10 + 300 × 1 + 200 × 30) / 1M = $0.0133 a request.
  expect(
    costOf(
      { ...busy, cachedPrefixShare: 0.3 },
      all("big"),
      on,
      fixtureData,
      "alternative",
    ),
  ).toBeCloseTo(34_473.6, 6);
});

// Where a provider leaves a value open, today's setup is priced with the
// reading that makes its bill lowest and an alternative with the cautious one.
const withMid = (p: Partial<ModelPrice["caching"]>): EngineData => ({
  ...fixtureData,
  snapshot: {
    ...fixtureData.snapshot,
    models: fixtureData.snapshot.models.map((m) =>
      m.id === "mid" ? { ...m, caching: { ...m.caching, ...p } } : m,
    ),
  },
});
const onMid = { ...busy, modelId: "mid" };

test("an assumed cache minimum: none for today, the assumed one for an alternative", () => {
  const data = withMid({ minPrefixTokens: 1_024, minPrefixAssumed: true });
  const l = { ...onMid, cachedPrefixShare: 0.6 }; // a 600-token prefix
  // Today, cached: (400 × 2 + 600 × 0.5 + 200 × 6) / 1M = $0.0023 a request.
  expect(costOf(l, all("mid"), off, data, "today")).toBeCloseTo(5_961.6, 6);
  // An alternative, under 1,024: list, (1,000 × 2 + 200 × 6) / 1M = $0.0032.
  expect(costOf(l, all("mid"), off, data, "alternative")).toBeCloseTo(
    8_294.4,
    6,
  );
});

test("a minimum worded either way: per request for today, per prefix for an alternative", () => {
  const l = { ...onMid, cachedPrefixShare: 0.3 }; // 300 of 1,000 tokens
  // Today, 1,000 input tokens clear mid's 400: (700 × 2 + 300 × 0.5 + 200 ×
  // 6) / 1M = $0.00275 a request. An alternative, a 300-token prefix does not.
  const unclear = withMid({ minPrefixOf: "unclear" });
  expect(costOf(l, all("mid"), off, unclear, "today")).toBeCloseTo(7_128, 6);
  expect(costOf(l, all("mid"), off, unclear, "alternative")).toBeCloseTo(
    8_294.4,
    6,
  );
  // Worded per request, both take the request reading.
  const request = withMid({ minPrefixOf: "request" });
  for (const stance of ["today", "alternative"] as const)
    expect(costOf(l, all("mid"), off, request, stance)).toBeCloseTo(7_128, 6);
});

test("an assumed cache lifetime: every request a hit for today, 300 s for an alternative", () => {
  const data = withMid({ ttlAssumed: true });
  // 8,640 requests: one per 300 s lifetime, so an alternative hits 1 − e^−1.
  const l = { ...onMid, requestsPerMonth: 8_640, cachedPrefixShare: 0.5 };
  // Today: (500 × 2 + 500 × 0.5 + 200 × 6) / 1M = $0.00245 a request.
  expect(costOf(l, all("mid"), off, data, "today")).toBeCloseTo(21.168, 6);
  const h = 1 - Math.exp(-1);
  expect(costOf(l, all("mid"), off, data, "alternative")).toBeCloseTo(
    (8_640 * (1_000 + 500 * (h * 0.5 + (1 - h) * 2) + 1_200)) / 1e6,
    6,
  );
});

test("cache prices on batched requests: today's setup only, unless the provider says they are separate", () => {
  const on = { batch: true, explicitCaching: false };
  const l = { ...onMid, cachedPrefixShare: 0.5, batchableShare: 0.5 };
  // Half of 2,592,000 requests in real time, cached: 1,296,000 × $0.00245 =
  // 3,175.20. The batched half at list: 1,296,000 × $0.0032 × 0.5 = 2,073.60;
  // cached: 1,296,000 × $0.00245 × 0.5 = 1,587.60.
  for (const withBatch of ["combines", "unstated"] as const) {
    const data = withMid({ withBatch });
    expect(costOf(l, all("mid"), on, data, "today")).toBeCloseTo(4_762.8, 6);
    expect(costOf(l, all("mid"), on, data, "alternative")).toBeCloseTo(
      5_248.8,
      6,
    );
  }
  const separate = withMid({ withBatch: "separate" });
  expect(costOf(l, all("mid"), on, separate, "today")).toBeCloseTo(5_248.8, 6);
});

test("an unknown model ID is a programming error", () => {
  expect(() =>
    costOf(base, all("nope"), off, fixtureData, "alternative"),
  ).toThrow("nope");
});
