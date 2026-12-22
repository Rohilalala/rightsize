import { describe, expect, it } from "vitest";
import { engineData } from "@/data";
import type { EngineData } from "@/data/types";
import { fixtureData } from "@/engine/fixture";
import { runLine } from "@/engine/run";
import type { WorkloadLine } from "@/schema/workload";

// Each open rule is read on its own: the cheap way for the recommendation
// only where the same point is open, or documented to apply, for today's model.
const run = (patch: Partial<WorkloadLine> & { modelId: string }) =>
  runLine(
    {
      id: "l",
      label: "",
      requestsPerMonth: 100_000,
      inputTokens: 1_000,
      outputTokens: 200,
      task: "rag",
      quality: "frontier",
      cachedPrefixShare: 0,
      batchableShare: 0,
      usesCaching: false,
      usesBatch: false,
      ...patch,
    },
    engineData,
  );

describe("one open rule at a time (real data)", () => {
  // Sonnet 4.5 publishes no minimum; 5.6 words its own two ways. Both have a
  // published 300 s lifetime and combine batch with caching. Batched and
  // cached: (2,000 × $2 + 8,000 × $0.10 + 300 × $10) / 1M ÷ 2 × 200,000 =
  // $780; Opus 5.6 at $4, $0.20, $20 is $1,560; today $1,290.
  it("reads a newer Claude as today's model is, on a two-way minimum", () => {
    const r = run({
      modelId: "claude-sonnet-4-5-20250929",
      requestsPerMonth: 200_000,
      inputTokens: 10_000,
      outputTokens: 300,
      cachedPrefixShare: 0.8,
      batchableShare: 1,
      usesCaching: true,
      usesBatch: true,
    });
    expect(r.currentCost).toBeCloseTo(1_290, 0);
    // No top-tier model costs less than $1,290 (Opus 5.6 is $1,560), so by the
    // newer-version rule (design point 39) Sonnet 5.6 is recommended.
    expect(r.recommendedModelId).toBe("claude-sonnet-5-6");
    expect(r.optimisedCost).toBeCloseTo(780, 0);
    // Opus 5.6 lists dearer than Sonnet 4.5 ($4 against $3), so it shares no
    // cheap reading: batched at list it is dearer than in real time, where
    // (2,000 × $4 + 8,000 × $0.20 + 300 × $20) / 1M × 200,000 = $3,120.
    expect(
      r.options.map((o) => [o.modelId, Math.round(o.monthlyCost)]),
    ).toContainEqual(["claude-opus-5-6", 3_120]);
  });

  it("moves Claude Sonnet 4 to Sonnet 5.6 for agentic work", () => {
    const r = run({
      modelId: "claude-sonnet-4-20250514",
      task: "agentic",
      requestsPerMonth: 71_571,
      inputTokens: 45_341,
      outputTokens: 827,
      cachedPrefixShare: 0.8,
      batchableShare: 1,
      usesCaching: true,
      usesBatch: true,
    });
    expect(r.currentCost).toBeCloseTo(1_808, 0);
    expect(r.recommendedModelId).toBe("claude-sonnet-5-6");
    expect(r.optimisedCost).toBeCloseTo(1_076, 0);
  });

  it("moves Gemini 3.1 Pro Preview to Helium", () => {
    const r = run({
      modelId: "gemini-3.1-pro-preview",
      quality: "cheapest",
      requestsPerMonth: 3_000,
      inputTokens: 60_000,
      outputTokens: 800,
      cachedPrefixShare: 0.95,
    });
    expect(r.currentCost).toBeCloseTo(81, 0);
    expect(r.recommendedModelId).toBe("gemini-helium");
    expect(r.optimisedCost).toBeCloseTo(44, 0);
  });

  it("moves GPT-5.1 to GPT-6.1 Terra", () => {
    const r = run({
      modelId: "gpt-5.1",
      task: "chat",
      quality: "good_enough",
      requestsPerMonth: 200_000,
      inputTokens: 20_000,
      outputTokens: 500,
      cachedPrefixShare: 0.8,
      batchableShare: 1,
      usesBatch: true,
    });
    expect(r.recommendedModelId).toBe("gpt-6.1-terra");
    const afterSwitch = r.math.find((m) => m.step === "downgrade")?.inputs.cost;
    expect(Number(afterSwitch)).toBeCloseTo(730, -1);
  });
});

// A model that lists dearer can only win on cache hits we have assumed, so it
// shares no cheap reading. Gemini 3.1 Pro Preview is $2 and $12, Neon $3 and
// $15: at 80% hits the "14% saving" of a switch would cost 13% more.
it("real data: a dearer list price is never read today's way", () => {
  const r = run({
    modelId: "gemini-3.1-pro-preview",
    requestsPerMonth: 380_110,
    inputTokens: 13_324,
    outputTokens: 347,
    cachedPrefixShare: 0.95,
    batchableShare: 1,
    usesBatch: true,
  });
  expect(r.recommendedModelId).not.toBe("gemini-4-neon");
  expect(r.optimisedCost).toBeLessThanOrEqual(r.currentCost);
});

// Sonnet 4.6 words its minimum two ways, so the point is open for today's
// model. Sonnet 5.6's 512 tokens are then read on the whole request (513), not
// on the 410-token prefix: (102.6 × $2 + 410.4 × $0.10 + 100 × $10) / 1M ÷ 2,
// every request batched, × 1,000,000 = $623.12.
it("real data: a two-way minimum is open for today's model", () => {
  const r = run({
    modelId: "claude-sonnet-4-6",
    requestsPerMonth: 1_000_000,
    inputTokens: 513,
    outputTokens: 100,
    cachedPrefixShare: 0.8,
    batchableShare: 1,
    usesCaching: true,
    usesBatch: true,
  });
  expect(r.recommendedModelId).toBe("claude-sonnet-5-6");
  expect(r.optimisedCost).toBeCloseTo(623.12, 2);
});

// No provider rates two models that differ this way, so a fixture: Big states
// its 300 s lifetime, Twin lists a little cheaper and states none.
it("an unpublished lifetime is not read as every hit when today's is published", () => {
  const [big] = fixtureData.snapshot.models;
  const data: EngineData = {
    ...fixtureData,
    snapshot: {
      id: "lifetimes",
      models: [
        big,
        {
          ...big,
          id: "twin",
          name: "Twin",
          inputPerM: 9,
          outputPerM: 29,
          caching: {
            ...big.caching,
            readPerM: 0.9,
            writePerM: 11,
            ttlAssumed: true,
          },
        },
      ],
    },
    tiers: [
      ...fixtureData.tiers,
      ...fixtureData.tiers
        .filter((t) => t.modelId === "big")
        .map((t) => ({ ...t, modelId: "twin" })),
    ],
  };
  const r = runLine(
    {
      id: "l",
      label: "",
      modelId: "big",
      requestsPerMonth: 10_000,
      inputTokens: 1_000,
      outputTokens: 200,
      task: "rag",
      quality: "frontier",
      cachedPrefixShare: 0.9,
      batchableShare: 0,
      usesCaching: true,
      usesBatch: false,
    },
    data,
  );
  const h = 1 - Math.exp(-(10_000 / 2_592_000) * 300);
  const twin = 100 * 9 + 900 * (h * 0.9 + (1 - h) * 11) + 200 * 29;
  expect(r.recommendedModelId).toBe("twin");
  expect(r.optimisedCost).toBeCloseTo((10_000 * twin) / 1e6, 6);
  expect(r.math.at(-1)?.inputs["twin.cacheTtlSeconds"]).toBe(300);
});
