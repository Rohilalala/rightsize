import { expect, test } from "vitest";
import {
  bandOf,
  fillStep,
  introSpan,
  LETTERS,
  letterIndex,
  litCount,
  rollDirection,
  rollSpan,
  splitGlyphs,
  tickDelay,
} from "./motion";

const shape = (v: string) =>
  splitGlyphs(v)?.map((g) => `${g.key}:${g.ch}${g.digit ? "" : "!"}`);

test("a formatted figure splits into place-keyed digits and fixed glyphs", () => {
  expect(shape("$2,800")).toEqual([
    "pre:$!",
    "i3:2",
    "c3:,!",
    "i2:8",
    "i1:0",
    "i0:0",
  ]);
  expect(shape("$271.25")).toEqual([
    "pre:$!",
    "i2:2",
    "i1:7",
    "i0:1",
    "pt:.!",
    "f1:2",
    "f2:5",
  ]);
  expect(shape("65")).toEqual(["i1:6", "i0:5"]);
  expect(shape("$30,345")).toEqual([
    "pre:$!",
    "i4:3",
    "i3:0",
    "c3:,!",
    "i2:3",
    "i1:4",
    "i0:5",
  ]);
  // Units keep their key whatever the length, so columns line up.
  expect(splitGlyphs("$644")?.at(-1)?.key).toBe("i0");
  // Ranks put the glyphs back in reading order.
  const g = splitGlyphs("$1,234,567") ?? [];
  expect([...g].sort((a, b) => a.rank - b.rank)).toEqual(g);
});

test("states that are not plain figures do not roll", () => {
  expect(splitGlyphs("—")).toBeNull();
  expect(splitGlyphs("<$0.01")).toBeNull();
  expect(splitGlyphs("")).toBeNull();
});

test("a figure rolls one way: up when it grows, down when it shrinks", () => {
  expect(rollDirection("$1,393", "$30,345")).toBe("up");
  expect(rollDirection("$2,800", "$271.25")).toBe("down");
  expect(rollDirection("$644", "$644")).toBeNull();
});

test("a digit's strip travels forward when rolling up and back when rolling down", () => {
  expect(rollSpan(3, 7, "up")).toEqual([3, 7]);
  expect(rollSpan(7, 3, "up")).toEqual([7, 13]); // 7 → 8 → 9 → 0 → … 3
  expect(rollSpan(3, 7, "down")).toEqual([13, 7]); // 3 → 2 → 1 → 0 → 9 → 8 → 7
  expect(rollSpan(7, 3, "down")).toEqual([17, 3]);
  expect(rollSpan(5, 5, "up")).toEqual([5, 5]);
  for (const dir of ["up", "down"] as const)
    for (let a = 0; a < 10; a++)
      for (let b = 0; b < 10; b++) {
        const [p0, p1] = rollSpan(a, b, dir);
        expect(p0 % 10).toBe(a);
        expect(p1 % 10).toBe(b);
        expect(p0 >= 0 && p1 < 20).toBe(true);
        if (a !== b) expect(dir === "up" ? p1 > p0 : p1 < p0).toBe(true);
      }
});

test("on first appearance column k spins 3 + k steps up to its digit", () => {
  expect([0, 1, 2, 3].map((k) => introSpan(4, k))).toEqual([
    [11, 14],
    [10, 14],
    [9, 14],
    [8, 14],
  ]);
  for (let d = 0; d < 10; d++) {
    const [p0, p1] = introSpan(d, 0);
    expect(p1 - p0).toBe(3);
    expect(p1 % 10).toBe(d);
  }
});

test("the ring lights round(score / 100 × 48) ticks", () => {
  expect(litCount(0)).toBe(0);
  expect(litCount(10)).toBe(5);
  expect(litCount(65)).toBe(31);
  expect(litCount(100)).toBe(48);
  expect(litCount(140)).toBe(48);
});

test("a sweep steps 14 ms a tick, faster when long, and starts at the old count", () => {
  expect(fillStep(5, 10)).toBe(14);
  expect(fillStep(0, 48)).toBeCloseTo(520 / 48);
  expect(fillStep(48, 0)).toBeCloseTo(520 / 48);
  // Filling up from 5: tick 5 first, then 6, 7 …
  expect([5, 6, 7].map((i) => tickDelay(i, 5, 14))).toEqual([0, 14, 28]);
  // Filling out from 31: tick 30 goes before tick 20.
  expect(tickDelay(30, 31, 10)).toBeLessThan(tickDelay(20, 31, 10));
});

test("letters run worst to best, so a better grade rolls up through the ones between", () => {
  expect(LETTERS).toEqual(["F", "D", "C", "B", "A"]);
  expect(letterIndex("C") - letterIndex("F")).toBe(2); // F → D → C
  expect(letterIndex("A")).toBeGreaterThan(letterIndex("B"));
  expect(bandOf("A")).toBe("teal");
  expect(bandOf("C")).toBe("amber");
  expect(bandOf("F")).toBe("danger");
});
