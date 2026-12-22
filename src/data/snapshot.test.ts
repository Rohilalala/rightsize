import { expect, test } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-22";
import type { Provider } from "@/data/types";
import { BATCH_CACHE_PROVIDERS } from "@/engine/explain";

const PROVIDERS: Provider[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "open_weight",
];
// DeepSeek sells two models (pricing page); neither is a mid tier.
const NO_MID: Provider[] = ["deepseek"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const { models } = snapshot;

test("all six providers are present", () =>
  expect(new Set(models.map((m) => m.provider))).toEqual(new Set(PROVIDERS)));

test("model IDs are unique", () =>
  expect(new Set(models.map((m) => m.id)).size).toBe(models.length));

test("each provider has a flagship, a mid (except DeepSeek) and a small", () => {
  for (const p of PROVIDERS) {
    const roles = models.filter((m) => m.provider === p).map((m) => m.role);
    const needed = NO_MID.includes(p)
      ? ["flagship", "small"]
      : ["flagship", "mid", "small"];
    for (const role of needed) expect(roles, `${p} ${role}`).toContain(role);
  }
});

test("every open-weight model names its host", () => {
  for (const m of models.filter((m) => m.provider === "open_weight"))
    expect(m.host, m.id).toBeTruthy();
});

test("list prices are finite and positive", () => {
  for (const m of models) {
    for (const price of [m.inputPerM, m.outputPerM]) {
      expect(Number.isFinite(price), m.id).toBe(true);
      expect(price, m.id).toBeGreaterThan(0);
    }
  }
});

test("batchDiscount is null or strictly between 0 and 1", () => {
  for (const m of models) {
    if (m.batchDiscount === null) continue;
    expect(m.batchDiscount, m.id).toBeGreaterThan(0);
    expect(m.batchDiscount, m.id).toBeLessThan(1);
  }
});

test("caching fields match caching.kind", () => {
  for (const { id, inputPerM, caching: c } of models) {
    if (c.kind === "none") {
      expect(c.readPerM, id).toBeUndefined();
      expect(c.writePerM, id).toBeUndefined();
      expect(c.minPrefixTokens, id).toBeUndefined();
      continue;
    }
    expect(c.readPerM, id).toBeDefined();
    expect(c.readPerM ?? Number.NaN, id).toBeLessThan(inputPerM);
    expect(c.ttlSeconds ?? Number.NaN, id).toBeGreaterThan(0);
    expect(c.sourceUrl, id).toBeTruthy();
    expect(Number.isInteger(c.minPrefixTokens), id).toBe(true);
    expect(c.minPrefixTokens ?? Number.NaN, id).toBeGreaterThan(0);
    expect(c.minPrefixSourceUrl, id).toBeTruthy();
  }
});

test("an assumed cache minimum is 1,024 tokens and the model's note says so", () => {
  for (const m of models.filter((m) => m.caching.minPrefixAssumed)) {
    expect(m.caching.minPrefixTokens, m.id).toBe(1_024);
    expect(m.note, m.id).toContain("1,024 tokens");
  }
});

// Pins the transcription of the pricing pages read on 2026-12-22.
test("long-prompt bands: GPT-5.4 and later above 272,000 tokens, Haiku 5.5 above 100,000, Gemini Pro above 200,000, no other", () => {
  const banded = Object.fromEntries(
    models.flatMap(({ id, longPrompt: p }) =>
      p ? [[id, [p.above, p.inputX, p.outputX]]] : [],
    ),
  );
  // The small GPT-5.4 models and GPT-5.3 Codex take 272,000 at most.
  const gpt = models.filter(
    (m) =>
      /^gpt-(5\.[456]|6)/.test(m.id) && !/^gpt-5\.4-(mini|nano)$/.test(m.id),
  );
  expect(gpt).toHaveLength(15);
  expect(banded).toEqual({
    ...Object.fromEntries(gpt.map((m) => [m.id, [272_000, 2, 1.5]])),
    "claude-haiku-5-5": [100_000, 5, 5],
    "gemini-3.1-pro-preview": [200_000, 2, 1.5],
  });
  // The model's own note describes the same band.
  for (const m of models)
    if (m.longPrompt)
      expect(m.note, m.id).toContain(m.longPrompt.above.toLocaleString("en"));
});

test("input caps below the window, from each model's own page; no other model has one", () => {
  const capped = Object.fromEntries(
    models
      .filter((m) => m.maxInputTokens !== undefined)
      .map((m) => [m.id, m.maxInputTokens]),
  );
  expect(capped).toEqual({
    "gpt-6.3-astra": 922_000,
    "gpt-6.2-astra": 922_000,
    "gpt-6-astra": 922_000,
    "gpt-6.2-sol": 922_000,
    "gpt-6.1-sol": 922_000,
    "gpt-6-sol": 922_000,
    "gpt-5.6-sol": 922_000,
    "gpt-5.6-terra": 922_000,
    "gpt-5.6-luna": 922_000,
    "gpt-5.4-mini": 272_000,
    "gpt-5.4-nano": 272_000,
    "gpt-5.3-codex": 272_000,
  });
  for (const id of Object.keys(capped)) {
    const m = models.find((x) => x.id === id);
    expect(m?.maxInputTokens ?? 0, id).toBeLessThan(m?.contextWindow ?? 0);
  }
});

test("a published cache minimum says what it is measured on", () => {
  for (const { id, caching: c } of models)
    if (c.minPrefixTokens !== undefined && !c.minPrefixAssumed)
      expect(["prefix", "request", "unclear"], id).toContain(c.minPrefixOf);
});

test("every model with both caching and batch records whether they combine", () => {
  for (const { id, caching: c, batchDiscount } of models) {
    const both = c.kind !== "none" && batchDiscount !== null;
    expect(c.withBatch !== undefined, id).toBe(both);
    if (both) expect(c.withBatchSourceUrl, id).toBeTruthy();
  }
});

test("an assumed cache lifetime is 300 s and the model's note says so", () => {
  for (const m of models.filter((m) => m.caching.ttlAssumed)) {
    expect(m.caching.ttlSeconds, m.id).toBe(300);
    expect(m.note, m.id).toContain("300 s");
  }
});

// Today's setup is priced with the reading that makes its bill lowest:
// caching where the rule is open. That is the lowest only if caching never
// costs more than list, which holds when there is no cache-write premium
// (explicit caching is already skipped when it costs more).
test("automatic caching with an open minimum or lifetime has no write premium", () => {
  for (const { id, inputPerM, caching: c } of models) {
    const open =
      c.minPrefixAssumed || c.minPrefixOf === "unclear" || c.ttlAssumed;
    if (c.kind === "automatic" && open)
      expect(c.writePerM ?? inputPerM, id).toBe(inputPerM);
  }
});

test("a context figure given as an input limit or as a rounded number says so", () => {
  const rounded = Object.fromEntries(
    models
      .filter((m) => m.contextPublishedAs !== undefined)
      .map((m) => [m.id, m.contextPublishedAs]),
  );
  for (const [id, text] of Object.entries(rounded))
    expect(text, id).toMatch(/^\d+[MK]( tokens)?$/);
  // Google gives "Input token limit" for all but Gemini 4, whose pages give
  // one window.
  expect(models.filter((m) => m.contextIsInputLimit).map((m) => m.id)).toEqual(
    models.filter((m) => /^gemini-[23]/.test(m.id)).map((m) => m.id),
  );
});

test("context windows are positive whole token counts", () => {
  for (const m of models)
    if (m.contextWindow !== undefined) {
      expect(Number.isInteger(m.contextWindow), m.id).toBe(true);
      expect(m.contextWindow, m.id).toBeGreaterThan(0);
    }
});

test("a cache write never costs less than normal input", () => {
  for (const m of models) {
    if (m.caching.writePerM === undefined) continue;
    expect(m.caching.writePerM, m.id).toBeGreaterThanOrEqual(m.inputPerM);
  }
});

test("every source URL is https, and every batch discount has one", () => {
  for (const m of models) {
    const urls = [
      m.sourceUrl,
      m.caching.sourceUrl,
      m.caching.minPrefixSourceUrl,
      m.caching.withBatchSourceUrl,
      m.batchSourceUrl,
      m.longPrompt?.sourceUrl,
      m.contextSourceUrl,
      m.maxInputSourceUrl,
    ];
    for (const url of urls.filter((u) => u !== undefined))
      expect(url, m.id).toMatch(/^https:\/\//);
    if (m.batchDiscount !== null) expect(m.batchSourceUrl, m.id).toBeTruthy();
  }
});

test("a cache minimum, long-prompt band or context window has its own source and date", () => {
  for (const m of models) {
    const has = (n: number | undefined, url: string | undefined) => {
      if (n === undefined) return false;
      expect(url, m.id).toBeTruthy();
      return true;
    };
    const any = [
      has(m.caching.minPrefixTokens, m.caching.minPrefixSourceUrl),
      has(m.longPrompt?.above, m.longPrompt?.sourceUrl),
      has(m.contextWindow, m.contextSourceUrl),
      has(m.maxInputTokens, m.maxInputSourceUrl),
    ].some(Boolean);
    if (any) expect(m.limitsCheckedOn, m.id).toMatch(DATE);
    if (m.longPrompt) expect(m.longPrompt.checkedOn, m.id).toMatch(DATE);
  }
});

test("dates are YYYY-MM-DD", () => {
  for (const m of models) {
    expect(m.checkedOn, m.id).toMatch(DATE);
    if (m.retiresOn !== undefined) expect(m.retiresOn, m.id).toMatch(DATE);
  }
});

test("legacy models exist for at least four providers", () => {
  const legacy = new Set(
    models.filter((m) => m.role === "legacy").map((m) => m.provider),
  );
  expect(legacy.size).toBeGreaterThanOrEqual(4);
});

// The "stops the batch" note quotes each of these providers on cache prices
// inside a batch and on hits not being guaranteed.
test("cache prices inside a batch are documented only for providers the note can name", () => {
  const who = models.flatMap((m) =>
    m.caching.withBatch === "combines" ||
    m.caching.withBatch === "cache_full_price"
      ? [m.provider]
      : [],
  );
  expect([...new Set(who)].sort()).toEqual(
    Object.keys(BATCH_CACHE_PROVIDERS).sort(),
  );
});
