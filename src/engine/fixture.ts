import type { EngineData } from "@/data/types";
import { TASKS } from "@/schema/workload";

// Round-number prices for engine tests. Not real prices.
const sourceUrl = "https://example.com/fixture";
const checkedOn = "2026-01-01";

export const fixtureData: EngineData = {
  snapshot: {
    id: "fixture",
    models: [
      {
        id: "big",
        provider: "openai",
        name: "Big",
        role: "flagship",
        inputPerM: 10,
        outputPerM: 30,
        caching: {
          kind: "explicit",
          readPerM: 1,
          writePerM: 12.5,
          ttlSeconds: 300,
          sourceUrl,
          minPrefixTokens: 256,
          minPrefixSourceUrl: sourceUrl,
        },
        batchDiscount: 0.5,
        batchSourceUrl: sourceUrl,
        sourceUrl,
        checkedOn,
      },
      {
        id: "mid",
        provider: "openai",
        name: "Mid",
        role: "mid",
        inputPerM: 2,
        outputPerM: 6,
        caching: {
          kind: "automatic",
          readPerM: 0.5,
          ttlSeconds: 300,
          sourceUrl,
          minPrefixTokens: 400,
          minPrefixSourceUrl: sourceUrl,
        },
        batchDiscount: 0.5,
        batchSourceUrl: sourceUrl,
        sourceUrl,
        checkedOn,
        contextWindow: 160_000,
        contextSourceUrl: sourceUrl,
        limitsCheckedOn: checkedOn,
      },
      {
        id: "small",
        provider: "openai",
        name: "Small",
        role: "small",
        inputPerM: 0.2,
        outputPerM: 0.6,
        caching: { kind: "none" },
        batchDiscount: null,
        sourceUrl,
        checkedOn,
        longPrompt: {
          above: 100_000,
          inputX: 5,
          outputX: 5,
          sourceUrl,
          checkedOn,
        },
        limitsCheckedOn: checkedOn,
      },
    ],
  },
  tiers: TASKS.flatMap((task) => [
    { modelId: "big", task, tier: "A", sourceUrl, judgment: false },
    { modelId: "mid", task, tier: "B", sourceUrl, judgment: false },
    {
      modelId: "small",
      task,
      tier: task === "agentic" ? "none" : "C",
      sourceUrl,
      judgment: false,
    },
  ]),
  routingEasyShare: {
    chat: 0.5,
    classification: 0.5,
    summarisation: 0.5,
    code: 0.5,
    rag: 0.5,
    agentic: 0.5,
  },
  routingSourceUrl: sourceUrl,
  meterlineDiscount: 0.2,
};
