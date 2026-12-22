import { expect, test } from "vitest";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { byFamily, familyOf } from "./family";

const { models } = snapshot;

test("every model has a family; only one-off open-weight models share Others", () => {
  for (const m of models)
    if (m.provider !== "open_weight")
      expect(familyOf(m.name), m.name).not.toBe("Others");
  for (const [name, family] of [
    ["GPT-6.2 Sol", "Sol"],
    ["GPT-6.3 Astra", "Astra"],
    ["GPT-5.5 Pro", "GPT-5"],
    ["GPT-4o mini", "GPT-4"],
    ["Claude Opus 4.8", "Opus"],
    ["Gemini Carbon", "Gemini 4"],
    ["Gemini 2.5 Flash-Lite", "Gemini Flash-Lite"],
    ["Mistral Large 4", "Mistral Large"],
    ["GLM-5.3", "GLM"],
  ])
    expect(familyOf(name), name).toBe(family);
});

test("grouping keeps every model once, newest first in a family, Others last", () => {
  const groups = byFamily(models);
  const all = groups.flatMap(([, ms]) => ms);
  expect(all).toHaveLength(models.length);
  expect(new Set(all).size).toBe(models.length);
  expect(groups.at(-1)?.[0]).toBe("Others");
  const family = (name: string) =>
    groups.find(([f]) => f === name)?.[1].map((m) => m.name);
  expect(family("Sonnet")).toEqual(
    ["5.6", "5.5", "5", "4.6", "4.5", "4"].map((v) => `Claude Sonnet ${v}`),
  );
  expect(family("Sol")).toEqual(
    ["6.2", "6.1", "6", "5.6"].map((v) => `GPT-${v} Sol`),
  );
});
