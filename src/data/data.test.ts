import { expect, test } from "vitest";
import { engineData } from "@/data";
import type { Tier } from "@/data/types";
import { TASKS, type TaskType } from "@/schema/workload";

const { snapshot, tiers, routingEasyShare } = engineData;
const roles = new Map(snapshot.models.map((m) => [m.id, m.role]));
const current = snapshot.models.filter((m) => m.role !== "legacy");

test("one tier entry per (current model, task) pair: 20 x 6 = 120, no duplicates", () => {
  const pairs = tiers.map((t) => `${t.modelId} ${t.task}`);
  expect(tiers).toHaveLength(120);
  expect(new Set(pairs).size).toBe(tiers.length);
  expect(new Set(pairs)).toEqual(
    new Set(current.flatMap((m) => TASKS.map((task) => `${m.id} ${task}`))),
  );
});

test("no tier entry names a legacy model or an ID missing from the snapshot", () => {
  for (const t of tiers) {
    expect(roles.has(t.modelId), t.modelId).toBe(true);
    expect(roles.get(t.modelId), t.modelId).not.toBe("legacy");
  }
});

test("every tier entry has an https source and a note", () => {
  for (const t of tiers) {
    const at = `${t.modelId} ${t.task}`;
    expect(t.sourceUrl, at).toMatch(/^https:\/\//);
    expect(t.note, at).toBeTruthy();
  }
});

test("every task has at least one tier-A model", () => {
  for (const task of TASKS)
    expect(
      tiers.some((t) => t.task === task && t.tier === "A"),
      task,
    ).toBe(true);
});

test("routing easy shares cover all six tasks within 0-1, agentic 0", () => {
  expect(Object.keys(routingEasyShare).sort()).toEqual([...TASKS].sort());
  for (const task of TASKS) {
    expect(routingEasyShare[task], task).toBeGreaterThanOrEqual(0);
    expect(routingEasyShare[task], task).toBeLessThanOrEqual(1);
  }
  expect(routingEasyShare.agentic).toBe(0);
});

test("routing source is https", () =>
  expect(engineData.routingSourceUrl).toMatch(/^https:\/\//));

test("meterline discount is 0.2 and the snapshot is 2026-12-20", () => {
  expect(engineData.meterlineDiscount).toBe(0.2);
  expect(snapshot.id).toBe("2026-12-20");
});

// Pins the transcription of tiers-final.md: a changed tier fails here.
const COUNTS: Record<TaskType, Record<Tier, number>> = {
  chat: { A: 5, B: 5, C: 6, none: 4 },
  classification: { A: 3, B: 2, C: 9, none: 6 },
  summarisation: { A: 3, B: 2, C: 8, none: 7 },
  code: { A: 1, B: 6, C: 8, none: 5 },
  rag: { A: 3, B: 2, C: 2, none: 13 },
  agentic: { A: 6, B: 3, C: 4, none: 7 },
};

test("tier counts per task match the research", () => {
  for (const task of TASKS) {
    const counts: Record<Tier, number> = { A: 0, B: 0, C: 0, none: 0 };
    for (const t of tiers) if (t.task === task) counts[t.tier]++;
    expect(counts, task).toEqual(COUNTS[task]);
  }
});
