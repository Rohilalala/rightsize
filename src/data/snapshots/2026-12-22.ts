import type { ModelPrice, PriceSnapshot } from "@/data/types";
import { snapshot as previous } from "./2026-12-20";

// The 2026-12-20 snapshot, plus every other general text model the six
// providers still list a price for, read from their own pages on 2026-12-22.
// The older file stays: reports made before this one name it. Prices carried
// over keep the date they were read.
//
// Two of the new models are current and rated (Claude Opus 5.6 and Claude
// Sonnet 5.6). The rest can be entered as what someone runs today and are
// never recommended: `legacy` where the provider has a newer version, `other`
// where the model is current but we have not rated it.

const ON = "2026-12-22";
type Entry = Partial<ModelPrice> &
  Pick<ModelPrice, "id" | "name" | "inputPerM" | "outputPerM">;

// A new entry with the terms of one already in the snapshot: same provider,
// same rules, its own prices, limits and pages.
function like(baseId: string, readPerM: number | null, e: Entry): ModelPrice {
  const base = previous.models.find((m) => m.id === baseId);
  if (!base) throw new Error(`No model ${baseId} in ${previous.id}`);
  const { maxInputTokens: _, maxInputSourceUrl: __, ...rest } = base;
  const { retiresOn: ___, note, ...terms } = rest;
  return {
    ...terms,
    role: "legacy",
    note,
    checkedOn: ON,
    limitsCheckedOn: ON,
    caching:
      readPerM === null
        ? { kind: "none", sourceUrl: base.caching.sourceUrl }
        : { ...base.caching, readPerM },
    ...e,
  };
}

// ── OpenAI ──────────────────────────────────────────────────────────────

const OPENAI = "https://developers.openai.com/api/docs";
const LONG =
  "Requests over 272,000 input tokens are billed entirely at Long rates (2x input and cached input; 1.5x output).";
const OLD_CACHE =
  "The docs give the cache lifetime only as typically 5 to 10 minutes of inactivity, or up to 24 hours with extended retention, and the minimum cacheable prefix only as varying by request settings: today's bill counts every request as a cache hit with no minimum; a change assumes 300 s (the lower bound) and 1,024 tokens.";

const openaiPage = (id: string) => ({
  batchSourceUrl: `${OPENAI}/models/${id}`,
  contextSourceUrl: `${OPENAI}/models/${id}`,
});
const longBand = {
  longPrompt: {
    above: 272_000,
    inputX: 2,
    outputX: 1.5,
    sourceUrl: `${OPENAI}/pricing`,
    checkedOn: ON,
  },
};
const cap = (id: string, maxInputTokens: number) => ({
  maxInputTokens,
  maxInputSourceUrl: `${OPENAI}/models/${id}`,
});

// GPT-5.6 and later: cache writes at 1.25x, kept 30 minutes.
function gptWithWrites(
  id: string,
  name: string,
  [inputPerM, outputPerM, readPerM, writePerM]: number[],
): ModelPrice {
  const m = like("gpt-6.2-sol", readPerM, {
    id,
    name,
    inputPerM,
    outputPerM,
    ...openaiPage(id),
    ...cap(id, 922_000),
    note: `${LONG} The model page caps input at 922,000 tokens within the 1,050,000-token context window.`,
  });
  return { ...m, caching: { ...m.caching, writePerM } };
}

// Earlier models: no write price, no published lifetime.
function gptEarlier(
  id: string,
  name: string,
  [inputPerM, outputPerM, readPerM]: [number, number, number | null],
  contextWindow: number,
  more: Partial<ModelPrice> & { long?: boolean; cachedInBatch?: boolean } = {},
): ModelPrice {
  const { long, cachedInBatch = true, note, ...rest } = more;
  const m = like("gpt-4o", readPerM, {
    id,
    name,
    inputPerM,
    outputPerM,
    ...openaiPage(id),
    sourceUrl: `${OPENAI}/pricing`,
    contextWindow,
    ...(long && longBand),
    ...rest,
    note:
      [long && LONG, readPerM !== null && OLD_CACHE, note]
        .filter(Boolean)
        .join(" ") || undefined,
  });
  if (m.caching.kind === "none") return m;
  if (m.batchDiscount === null) {
    const { withBatch: _, withBatchSourceUrl: __, ...caching } = m.caching;
    return { ...m, caching };
  }
  return {
    ...m,
    caching: {
      ...m.caching,
      withBatch: cachedInBatch ? "combines" : "separate",
    },
  };
}

const NO_BATCH_PAGE =
  "The pricing page lists a batch price but the model page says the Batch API is not supported, so no batch discount is counted.";

const openai: ModelPrice[] = [
  gptWithWrites("gpt-6.2-astra", "GPT-6.2 Astra", [8, 40, 0.4, 10]),
  gptWithWrites("gpt-6-astra", "GPT-6 Astra", [10, 50, 1, 12.5]),
  gptWithWrites("gpt-6.1-sol", "GPT-6.1 Sol", [2, 10, 0.1, 2.5]),
  gptWithWrites("gpt-6-sol", "GPT-6 Sol", [2, 10, 0.2, 2.5]),
  gptWithWrites("gpt-5.6-sol", "GPT-5.6 Sol", [5, 30, 0.5, 6.25]),
  gptWithWrites("gpt-5.6-terra", "GPT-5.6 Terra", [2, 12, 0.2, 2.5]),
  gptWithWrites("gpt-5.6-luna", "GPT-5.6 Luna", [0.2, 1.2, 0.02, 0.25]),
  gptEarlier("gpt-5.5", "GPT-5.5", [5, 30, 0.5], 1_050_000, { long: true }),
  gptEarlier("gpt-5.5-pro", "GPT-5.5 Pro", [30, 180, null], 1_050_000, {
    long: true,
  }),
  gptEarlier("gpt-5.4", "GPT-5.4", [2.5, 15, 0.25], 1_050_000, { long: true }),
  gptEarlier("gpt-5.4-pro", "GPT-5.4 Pro", [30, 180, null], 1_050_000, {
    long: true,
    batchDiscount: null,
    note: NO_BATCH_PAGE,
  }),
  gptEarlier("gpt-5.4-mini", "GPT-5.4 mini", [0.75, 4.5, 0.075], 400_000, {
    ...cap("gpt-5.4-mini", 272_000),
  }),
  gptEarlier("gpt-5.4-nano", "GPT-5.4 nano", [0.2, 1.25, 0.02], 400_000, {
    ...cap("gpt-5.4-nano", 272_000),
    retiresOn: "2027-04-01",
  }),
  gptEarlier("gpt-5.3-codex", "GPT-5.3-Codex", [1.75, 14, 0.175], 400_000, {
    ...cap("gpt-5.3-codex", 272_000),
    sourceUrl: `${OPENAI}/models/gpt-5.3-codex`,
    batchDiscount: null,
    retiresOn: "2027-04-01",
  }),
  gptEarlier("gpt-5.2", "GPT-5.2", [1.75, 14, 0.175], 400_000),
  gptEarlier("gpt-5.2-pro", "GPT-5.2 Pro", [21, 168, null], 400_000, {
    batchDiscount: null,
    note: NO_BATCH_PAGE,
  }),
  gptEarlier("gpt-5.1", "GPT-5.1", [1.25, 10, 0.125], 400_000, {
    retiresOn: "2027-04-01",
  }),
  gptEarlier("gpt-4.1", "GPT-4.1", [2, 8, 0.5], 1_047_576, {
    cachedInBatch: false,
    retiresOn: "2027-01-14",
  }),
  gptEarlier("gpt-4.1-mini", "GPT-4.1 mini", [0.4, 1.6, 0.1], 1_047_576, {
    cachedInBatch: false,
    retiresOn: "2027-01-14",
  }),
];

// ── Anthropic ───────────────────────────────────────────────────────────

const CLAUDE = "https://platform.claude.com/docs/en";

// Cache writes are the 5-minute kind, 1.25x input; batch is half price.
function claude(
  id: string,
  name: string,
  [inputPerM, outputPerM, readPerM]: number[],
  minPrefixTokens: number | null,
  more: Partial<ModelPrice> = {},
): ModelPrice {
  const million = more.contextWindow === undefined;
  return {
    id,
    provider: "anthropic",
    name,
    role: "legacy",
    inputPerM,
    outputPerM,
    caching: {
      kind: "explicit",
      readPerM,
      writePerM: inputPerM * 1.25,
      ttlSeconds: 300,
      sourceUrl: `${CLAUDE}/build-with-claude/prompt-caching`,
      minPrefixTokens: minPrefixTokens ?? 1_024,
      minPrefixSourceUrl: `${CLAUDE}/build-with-claude/prompt-caching#cache-limitations`,
      ...(minPrefixTokens === null
        ? { minPrefixAssumed: true }
        : { minPrefixOf: "unclear" }),
      withBatch: "combines",
      withBatchSourceUrl: `${CLAUDE}/about-claude/pricing`,
    },
    batchDiscount: 0.5,
    batchSourceUrl: `${CLAUDE}/about-claude/pricing#batch-processing`,
    sourceUrl: `${CLAUDE}/about-claude/pricing#model-pricing`,
    checkedOn: ON,
    contextWindow: 1_000_000,
    contextSourceUrl: `${CLAUDE}/about-claude/models/overview`,
    contextPublishedAs: million ? "1M tokens" : "200K tokens",
    limitsCheckedOn: ON,
    ...more,
  };
}
const K200 = { contextWindow: 200_000 };
const LIMITED =
  "Limited availability: only for organizations Anthropic has verified.";
// Retired on Anthropic's own API, still sold by a cloud provider. `noMinimum`:
// the caching page no longer gives the model's minimum prefix.
const elsewhere = (
  name: string,
  on: string,
  where: string,
  noMinimum = false,
) => ({
  retired: `Anthropic retired ${name} on its own API on ${on}; it is still served on ${where}, which sets its own bill.`,
  note: [
    "The price is Anthropic's list price.",
    noMinimum &&
      "The caching page no longer gives this model's minimum prefix: today's bill counts none, a change assumes 1,024 tokens.",
  ]
    .filter(Boolean)
    .join(" "),
});

const anthropicNew: ModelPrice[] = [
  claude("claude-opus-5-6", "Claude Opus 5.6", [4, 20, 0.2], 512, {
    role: "mid",
  }),
  claude("claude-sonnet-5-6", "Claude Sonnet 5.6", [2, 10, 0.1], 512, {
    role: "mid",
  }),
];
const anthropicOther: ModelPrice[] = [
  claude("claude-fable-5-1", "Claude Fable 5.1", [10, 50, 0.25], 512),
  claude("claude-fable-5", "Claude Fable 5", [10, 50, 1], 512),
  claude("claude-mythos-5-2", "Claude Mythos 5.2", [8, 40, 0.2], 512, {
    role: "other",
    note: LIMITED,
  }),
  claude("claude-mythos-5-1", "Claude Mythos 5.1", [10, 50, 0.25], 512, {
    note: LIMITED,
  }),
  claude("claude-mythos-5", "Claude Mythos 5", [10, 50, 1], 512, {
    note: LIMITED,
  }),
  claude("claude-opus-5", "Claude Opus 5", [5, 25, 0.5], 512),
  claude("claude-opus-4-8", "Claude Opus 4.8", [5, 25, 0.5], 1_024),
  claude("claude-opus-4-7", "Claude Opus 4.7", [5, 25, 0.5], 2_048),
  claude("claude-opus-4-6", "Claude Opus 4.6", [5, 25, 0.5], 4_096),
  claude("claude-opus-4-5-20251101", "Claude Opus 4.5", [5, 25, 0.5], 4_096, {
    ...K200,
    retiresOn: "2027-01-22",
  }),
  claude("claude-opus-4-1-20250805", "Claude Opus 4.1", [15, 75, 1.5], 1_024, {
    ...K200,
    ...elsewhere(
      "Claude Opus 4.1",
      "2026-08-05",
      "Google Cloud (Google managed) and Amazon Bedrock",
    ),
  }),
  claude("claude-opus-4-20250514", "Claude Opus 4", [15, 75, 1.5], null, {
    ...K200,
    ...elsewhere(
      "Claude Opus 4",
      "2026-06-15",
      "Google Cloud (Google managed)",
      true,
    ),
  }),
  claude("claude-sonnet-5", "Claude Sonnet 5", [2, 10, 0.2], 1_024),
  claude(
    "claude-sonnet-4-5-20250929",
    "Claude Sonnet 4.5",
    [3, 15, 0.3],
    null,
    {
      ...K200,
      ...elsewhere("Claude Sonnet 4.5", "2026-11-30", "Amazon Bedrock", true),
    },
  ),
  claude("claude-sonnet-4-20250514", "Claude Sonnet 4", [3, 15, 0.3], null, {
    ...K200,
    ...elsewhere(
      "Claude Sonnet 4",
      "2026-06-15",
      "Google Cloud (Google managed)",
      true,
    ),
  }),
];

// ── Google ──────────────────────────────────────────────────────────────

const GOOGLE = "https://aistudio.google.com/docs";
const GEMINI_CACHE =
  "Cache lifetime not published: today's bill counts every request as a cache hit; a change assumes 300 s (the shortest any provider documents).";

function gemini(
  id: string,
  name: string,
  [inputPerM, outputPerM, readPerM]: number[],
  more: Partial<ModelPrice> = {},
  // The pricing page lists the same cached price in batch as outside it.
  withBatch: "combines" | "cache_full_price" = "combines",
): ModelPrice {
  const { note, ...rest } = more;
  const m = like("gemini-3-flash-preview", readPerM, {
    id,
    name,
    inputPerM,
    outputPerM,
    sourceUrl: `${GOOGLE}/pricing#${id}`,
    contextSourceUrl: `${GOOGLE}/models/${id}`,
    ...rest,
    note: [GEMINI_CACHE, note].filter(Boolean).join(" "),
  });
  return { ...m, caching: { ...m.caching, withBatch } };
}
const doubles = (name: string) =>
  `Google doubles the price of ${name} on 2027-01-01, to $1.50 input, $7.50 output and $0.15 cached input per 1M tokens.`;
// Names people still use whose requests Google now sends to another model and
// bills at that model's price.
const rerouted = (
  id: string,
  name: string,
  to: { id: string; name: string },
  prices: number[],
  more: Partial<ModelPrice> = {},
) =>
  gemini(id, name, prices, {
    sourceUrl: `${GOOGLE}/deprecations`,
    contextSourceUrl: `${GOOGLE}/models/${to.id}`,
    retired: `Google has retired ${name}: requests to it go to ${to.name} and are billed at its price.`,
    ...more,
  });
const FLASH = [0.75, 3.75, 0.075];

const google: ModelPrice[] = [
  gemini("gemini-4-hydrogen", "Gemini Hydrogen", [1.5, 7.5, 0.075], {
    role: "other",
    contextIsInputLimit: undefined,
  }),
  gemini("gemini-3.8-flash", "Gemini 3.8 Flash", FLASH, {
    role: "other",
    priceChange: doubles("Gemini 3.8 Flash"),
  }),
  gemini("gemini-3.6-flash", "Gemini 3.6 Flash", FLASH, {
    priceChange: doubles("Gemini 3.6 Flash"),
  }),
  gemini(
    "gemini-3.1-pro-preview",
    "Gemini 3.1 Pro Preview",
    [2, 12, 0.2],
    {
      role: "other",
      longPrompt: {
        above: 200_000,
        inputX: 2,
        outputX: 1.5,
        sourceUrl: `${GOOGLE}/pricing#gemini-3.1-pro-preview`,
        checkedOn: ON,
      },
      note: "Requests over 200,000 prompt tokens are billed at a higher band ($4 input, $18 output, $0.40 cached input per 1M). Cached input in a batch costs the same as outside one.",
    },
    "cache_full_price",
  ),
  gemini("gemini-3.1-flash-lite", "Gemini 3.1 Flash-Lite", [0.25, 1.5, 0.025], {
    retiresOn: "2027-05-07",
  }),
  rerouted(
    "gemini-3.7-flash",
    "Gemini 3.7 Flash",
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
    FLASH,
    { priceChange: doubles("Gemini 3.7 Flash") },
  ),
  rerouted(
    "gemini-3.5-flash",
    "Gemini 3.5 Flash",
    { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash" },
    FLASH,
    { priceChange: doubles("Gemini 3.5 Flash") },
  ),
  rerouted(
    "gemini-2.5-pro",
    "Gemini 2.5 Pro",
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
    FLASH,
    { priceChange: doubles("Gemini 2.5 Pro") },
  ),
  rerouted(
    "gemini-2.5-flash",
    "Gemini 2.5 Flash",
    { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
    [0.3, 2.5, 0.03],
  ),
];

// ── Mistral ─────────────────────────────────────────────────────────────

const MISTRAL = "https://docs.mistral.ai/models";
const million = { contextWindow: 1_000_000, contextPublishedAs: "1M" };

const mistral: ModelPrice[] = [
  like("mistral-large-4-0", 0.025, {
    id: "mistral-5-flash",
    name: "Mistral 5 Flash",
    role: "other",
    inputPerM: 0.21,
    outputPerM: 0.6,
    contextSourceUrl: `${MISTRAL}/mistral-5-flash`,
    ...million,
  }),
  like("mistral-large-4-0", 0.0125, {
    id: "mistral-5-nano",
    name: "Mistral 5 Nano",
    role: "other",
    inputPerM: 0.105,
    outputPerM: 0.3,
    contextSourceUrl: `${MISTRAL}/mistral-5-nano`,
    ...million,
  }),
  like("ministral-3b-2512", null, {
    id: "ministral-14b-2512",
    name: "Ministral 3 (14B)",
    role: "other",
    inputPerM: 0.2,
    outputPerM: 0.2,
    contextSourceUrl: `${MISTRAL}/ministral-3-14b-25-12`,
  }),
  like("ministral-3b-2512", null, {
    id: "ministral-8b-2512",
    name: "Ministral 3 (8B)",
    role: "other",
    inputPerM: 0.15,
    outputPerM: 0.15,
    contextSourceUrl: `${MISTRAL}/ministral-3-8b-25-12`,
  }),
  like("ministral-3b-2512", null, {
    id: "magistral-medium-2509",
    name: "Magistral Medium 1.2",
    inputPerM: 2,
    outputPerM: 5,
    contextWindow: 128_000,
    contextSourceUrl: `${MISTRAL}/magistral-medium-1-2-25-09`,
  }),
  like("ministral-3b-2512", null, {
    id: "magistral-small-2509",
    name: "Magistral Small 1.2",
    inputPerM: 0.5,
    outputPerM: 1.5,
    contextWindow: 128_000,
    contextSourceUrl: `${MISTRAL}/magistral-small-1-2-25-09`,
  }),
];

// ── Open-weight models on Together ──────────────────────────────────────

// [API ID, name, input, output, cached input, context window]
const TOGETHER: [string, string, number, number, number, number][] = [
  ["moonshotai/Kimi-K3.1-Pro", "Kimi K3.1 Pro", 2, 10, 0.2, 1_048_576],
  ["moonshotai/Kimi-K3", "Kimi K3", 3, 15, 0.3, 1_048_576],
  ["zai-org/GLM-5.3", "GLM-5.3", 1.26, 3.96, 0.234, 1_048_575],
  ["zai-org/GLM-5.3-Flash", "GLM-5.3 Flash", 0.15, 0.5, 0.03, 1_048_575],
  ["zai-org/GLM-5.2", "GLM-5.2", 1.4, 4.4, 0.26, 1_048_575],
  [
    "MiniMaxAI/MiniMax-M3.1-Flash",
    "MiniMax M3.1 Flash",
    0.15,
    0.6,
    0.015,
    1_048_576,
  ],
  ["stepfun-ai/Step-5", "Step 5", 1, 2.7, 0.1, 1_048_576],
  ["tencent/Hy4", "Hy4", 0.834, 2.501, 0.042, 1_048_576],
  [
    "thinkingmachines/Inkling-2-Small",
    "Inkling 2 Small",
    0.3,
    1,
    0.03,
    1_048_576,
  ],
  [
    "nvidia/NVIDIA-Nemotron-3.5-Super-VL",
    "Nemotron 3.5 Super VL",
    0.15,
    0.5,
    0.02,
    262_144,
  ],
  ["elorian-labs/glimpse-1.0", "Glimpse 1.0", 0.6, 3, 0.06, 262_144],
  [
    "ricursive-ai/Ripple-65B-Preview",
    "Ripple 65B Preview",
    0.2,
    0.6,
    0.02,
    131_072,
  ],
];
const OLDER_ON_TOGETHER = ["moonshotai/Kimi-K3", "zai-org/GLM-5.2"];

const openWeight = TOGETHER.map(
  ([id, name, inputPerM, outputPerM, readPerM, contextWindow]) =>
    like("meta-models/Muse-Spark-Open-816B-A42B", readPerM, {
      id,
      name,
      role: OLDER_ON_TOGETHER.includes(id) ? "legacy" : "other",
      inputPerM,
      outputPerM,
      contextWindow,
    }),
);

// ────────────────────────────────────────────────────────────────────────

const added = [
  ...openai,
  ...anthropicOther,
  ...google,
  ...mistral,
  ...openWeight,
];
const of = (list: ModelPrice[], provider: string) =>
  list.filter((m) => m.provider === provider);

export const snapshot: PriceSnapshot = {
  id: ON,
  // Provider by provider: the rated models, then the rest, newest first as
  // each provider lists them. The engine breaks an exact tie by this order.
  models: [...new Set(previous.models.map((m) => m.provider))].flatMap((p) => [
    ...of(previous.models, p)
      .filter((m) => m.role !== "legacy")
      .flatMap((m) =>
        m.id === "claude-fable-5-2" ? [m, ...anthropicNew] : [m],
      ),
    ...of(added, p),
    ...of(previous.models, p).filter((m) => m.role === "legacy"),
  ]),
};
