import { expect, test } from "vitest";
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
  expect(costOf(base, all("big"), off, fixtureData)).toBeCloseTo(1600, 6));

test("hit rate: none at zero volume, 63% at one request per lifetime, ~100% at high volume", () => {
  expect(cacheHitRate(0, 300)).toBe(0);
  expect(cacheHitRate(8_640, 300)).toBeCloseTo(0.632, 3);
  expect(cacheHitRate(2_592_000, 300)).toBeCloseTo(1, 6);
});

test("explicit caching at high volume", () => {
  const l = { ...base, requestsPerMonth: 2_592_000, cachedPrefixShare: 0.5 };
  expect(costOf(l, all("big"), off, fixtureData)).toBeCloseTo(41_472, 0);
  expect(
    costOf(l, all("big"), { batch: false, explicitCaching: true }, fixtureData),
  ).toBeCloseTo(29_808, 0);
});

test("batch and caching never apply to the same tokens", () => {
  const l = { ...base, cachedPrefixShare: 0.5, batchableShare: 1 };
  expect(
    costOf(l, all("big"), { batch: true, explicitCaching: true }, fixtureData),
  ).toBeCloseTo(800, 6);
});

test("explicit caching is skipped when the write premium would cost more", () => {
  const l = { ...base, requestsPerMonth: 10, cachedPrefixShare: 0.5 };
  expect(
    costOf(l, all("big"), { batch: false, explicitCaching: true }, fixtureData),
  ).toBeCloseTo(costOf(l, all("big"), off, fixtureData), 6);
});

test("automatic caching is always included", () => {
  const l = {
    ...base,
    modelId: "mid",
    requestsPerMonth: 2_592_000,
    cachedPrefixShare: 0.5,
  };
  expect(costOf(l, all("mid"), off, fixtureData)).toBeLessThan(
    2_592 * 2 + 518.4 * 6,
  );
  // At one request per 300 s lifetime, misses (no write price) pay inputPerM.
  const h = 1 - Math.exp(-1);
  expect(
    costOf({ ...l, requestsPerMonth: 8_640 }, all("mid"), off, fixtureData),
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
    costOf(l, split, { batch: true, explicitCaching: true }, fixtureData),
  ).toBeCloseTo(bigBatched + bigRealtime + small, 6);
});

test("an unknown model ID is a programming error", () => {
  expect(() => costOf(base, all("nope"), off, fixtureData)).toThrow("nope");
});
