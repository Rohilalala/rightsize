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
      continue;
    }
    expect(c.readPerM, id).toBeDefined();
    expect(c.readPerM ?? Number.NaN, id).toBeLessThan(inputPerM);
    expect(c.ttlSeconds ?? Number.NaN, id).toBeGreaterThan(0);
    expect(c.sourceUrl, id).toBeTruthy();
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
    const urls = [m.sourceUrl, m.caching.sourceUrl, m.batchSourceUrl];
    for (const url of urls.filter((u) => u !== undefined))
      expect(url, m.id).toMatch(/^https:\/\//);
    if (m.batchDiscount !== null) expect(m.batchSourceUrl, m.id).toBeTruthy();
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
