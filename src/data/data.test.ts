import { expect, test } from "vitest";
import { engineData } from "@/data";
import { inputOnly, type Tier } from "@/data/types";
import { TASKS, type TaskType } from "@/schema/workload";

const { snapshot, tiers, routingEasyShare } = engineData;
const roles = new Map(snapshot.models.map((m) => [m.id, m.role]));
const current = snapshot.models.filter((m) => !inputOnly(m));

test("one tier entry per (rated model, task) pair: 22 x 6 = 132, no duplicates", () => {
  const pairs = tiers.map((t) => `${t.modelId} ${t.task}`);
  expect(tiers).toHaveLength(132);
  expect(new Set(pairs).size).toBe(tiers.length);
  expect(new Set(pairs)).toEqual(
    new Set(current.flatMap((m) => TASKS.map((task) => `${m.id} ${task}`))),
  );
});

test("no tier entry names an older or unrated model or an ID missing from the snapshot", () => {
  for (const t of tiers) {
    expect(roles.has(t.modelId), t.modelId).toBe(true);
    expect(["legacy", "other"], t.modelId).not.toContain(roles.get(t.modelId));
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

test("meterline discount is 0.2 and the snapshot is 2026-12-22", () => {
  expect(engineData.meterlineDiscount).toBe(0.2);
  expect(snapshot.id).toBe("2026-12-22");
});

// Pins the transcription of tiers-final.md: a changed tier fails here.
const COUNTS: Record<TaskType, Record<Tier, number>> = {
  chat: { A: 5, B: 6, C: 7, none: 4 },
  classification: { A: 4, B: 1, C: 11, none: 6 },
  summarisation: { A: 4, B: 1, C: 10, none: 7 },
  code: { A: 1, B: 6, C: 10, none: 5 },
  rag: { A: 4, B: 1, C: 4, none: 13 },
  agentic: { A: 8, B: 3, C: 4, none: 7 },
};

test("tier counts per task match the research", () => {
  for (const task of TASKS) {
    const counts: Record<Tier, number> = { A: 0, B: 0, C: 0, none: 0 };
    for (const t of tiers) if (t.task === task) counts[t.tier]++;
    expect(counts, task).toEqual(COUNTS[task]);
  }
});

// R3 for the ratio boards, redone from the numbers in each note, so a score,
// its ratio, the catalogue top and the tier cannot drift apart.
test("a tier set by a ratio follows from the scores its note states", () => {
  let checked = 0;
  const tops = new Set<string>();
  for (const t of tiers) {
    const m = t.note?.match(
      /(AA Intelligence Index|Vals Index) ([\d.]+)%? .*? against catalogue top ([\d.]+)%? .*?: r = ([\d.]+), so (\w+) by R3/,
    );
    if (!m) continue;
    const [, board, score, top, ratio, tier] = m;
    const r = Number(score) / Number(top);
    expect(r, t.note).toBeCloseTo(Number(ratio), 3);
    const by = r >= 0.95 ? "A" : r >= 0.85 ? "B" : r >= 0.7 ? "C" : "none";
    expect(tier, t.note).toBe(by);
    expect(t.tier, `${t.modelId} ${t.task}`).toBe(by);
    expect(r, t.note).toBeLessThanOrEqual(1);
    tops.add(`${board} ${top}`);
    checked++;
  }
  expect(checked).toBeGreaterThan(30);
  expect(tops.size).toBe(2); // one catalogue top per board
});
