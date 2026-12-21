import { expect, test } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-20";
import type { Provider } from "@/data/types";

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

// Pins the transcription of the pricing pages read on 2026-12-21.
test("long-prompt bands: GPT-6.x above 272,000 tokens, Haiku 5.5 above 100,000, no other", () => {
  const banded = Object.fromEntries(
    models
      .filter((m) => m.longPromptAbove !== undefined)
      .map((m) => [m.id, m.longPromptAbove]),
  );
  expect(banded).toEqual({
    "gpt-6.3-astra": 272_000,
    "gpt-6.2-sol": 272_000,
    "gpt-6.1-terra": 272_000,
    "gpt-6-luna": 272_000,
    "claude-haiku-5-5": 100_000,
  });
  // The model's own note describes the same band.
  for (const m of models)
    if (m.longPromptAbove !== undefined)
      expect(m.note, m.id).toContain(m.longPromptAbove.toLocaleString("en"));
});

test("the notes of GPT-6.3 Astra and GPT-6.2 Sol give their 922,000-token input cap", () => {
  for (const id of ["gpt-6.3-astra", "gpt-6.2-sol"])
    expect(models.find((m) => m.id === id)?.note, id).toContain(
      "922,000 tokens",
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
      m.batchSourceUrl,
      m.longPromptSourceUrl,
      m.contextSourceUrl,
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
      has(m.longPromptAbove, m.longPromptSourceUrl),
      has(m.contextWindow, m.contextSourceUrl),
    ].some(Boolean);
    if (any) expect(m.limitsCheckedOn, m.id).toMatch(DATE);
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
