import { expect, it } from "vitest";
import { engineData } from "@/data";
import type { EngineData, ModelPrice } from "@/data/types";
import { CHANGE, costOf, TODAY } from "@/engine/cost";
import { batchCacheProvider } from "@/engine/explain";
import { fixtureData } from "@/engine/fixture";
import { runLine } from "@/engine/run";
import type { WorkloadLine } from "@/schema/workload";

const base: WorkloadLine = {
  id: "l",
  label: "",
  modelId: "big",
  requestsPerMonth: 100_000,
  inputTokens: 1_000,
  outputTokens: 200,
  task: "classification",
  quality: "cheapest",
  cachedPrefixShare: 0,
  batchableShare: 0,
  usesCaching: false,
  usesBatch: false,
};
const off = { batch: false, explicitCaching: false };
const model = (id: string): ModelPrice => {
  const m = engineData.snapshot.models.find((x) => x.id === id);
  if (!m) throw new Error(id);
  return m;
};

// GPT-6.3 Astra past 272,000 tokens: $16 input, $60 output, $0.80 cache read,
// $20 cache write. Ten requests a month, so the 30-minute cache mostly misses
// and both cache prices count.
it("past the band, cache reads and writes are billed at the band too", () => {
  const line = {
    ...base,
    requestsPerMonth: 10,
    inputTokens: 300_000,
    outputTokens: 1_000,
    cachedPrefixShare: 0.5,
  };
  const h = 1 - Math.exp(-(10 / 2_592_000) * 1_800);
  const perRequest =
    (150_000 * 16 + 150_000 * (h * 0.8 + (1 - h) * 20) + 1_000 * 60) / 1e6;
  expect(
    costOf(
      line,
      [{ modelId: "gpt-6.3-astra", share: 1 }],
      off,
      engineData,
      TODAY,
    ),
  ).toBeCloseTo(10 * perRequest, 9);
});

// Big, half of 1,000 tokens repeated, half of the requests able to wait, batch
// in use. Batched $0.008; in real time $0.016 at list, $0.0115 cached. Caching
// the other half and keeping the batch is $0.00975 a request; all real time,
// $0.0115.
it("keeps the batch and caches the rest where that beats real time", () => {
  const r = runLine(
    {
      ...base,
      quality: "frontier",
      requestsPerMonth: 10_000_000,
      cachedPrefixShare: 0.5,
      batchableShare: 0.5,
      usesBatch: true,
    },
    fixtureData,
  );
  expect(r.optimisedCost).toBeCloseTo(97_500, 6);
  expect(r.math.at(-1)?.inputs.batch).toBe("on");
});

it("counts a same-price-in-batch page as documented, and only with a batch", () => {
  const flash = model("gemini-3-flash-preview");
  expect(flash.caching.withBatch).toBe("cache_full_price");
  expect(batchCacheProvider(flash)).toBe("Google");
  expect(batchCacheProvider({ ...flash, batchDiscount: null })).toBeUndefined();
});

it("says when a line's requests do not fit a model that is ending", () => {
  const r = runLine(
    { ...base, modelId: "gpt-4o", inputTokens: 200_000 },
    engineData,
  );
  expect(r.unassessed).toBe(true);
  expect(r.notes).toContain(
    "GPT-4o has a provider-published shutdown date: 2027-01-14.",
  );
});

it("cites the band's and the off-peak pages in the math trail", () => {
  const BAND = "https://example.com/band";
  const HOURS = "https://example.com/off-peak";
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      id: "cited",
      models: fixtureData.snapshot.models.map((m) =>
        m.id === "small" && m.longPrompt
          ? {
              ...m,
              longPrompt: { ...m.longPrompt, sourceUrl: BAND },
              offPeak: {
                hours: 1,
                ofHours: 2,
                priceX: 0.5,
                sourceUrl: HOURS,
                checkedOn: "2026-01-01",
              },
            }
          : m,
      ),
    },
  };
  const line = { ...base, modelId: "small", inputTokens: 150_000 };
  const [today] = runLine(line, data).math;
  expect(today.sourceUrls).toEqual(expect.arrayContaining([BAND, HOURS]));
  // Within the band there is nothing to cite it for.
  const [short] = runLine({ ...line, inputTokens: 1_000 }, data).math;
  expect(short.sourceUrls).not.toContain(BAND);
  // A change pays the peak price.
  expect(
    costOf(line, [{ modelId: "small", share: 1 }], off, data, CHANGE),
  ).toBeGreaterThan(
    costOf(line, [{ modelId: "small", share: 1 }], off, data, TODAY),
  );
});
