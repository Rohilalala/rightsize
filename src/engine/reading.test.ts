import { describe, expect, it } from "vitest";
import { engineData } from "@/data";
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
