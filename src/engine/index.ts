import type { EngineData } from "@/data/types";
import { type Grade, gradeFor, type Letter } from "@/engine/grade";
import {
  type Lever,
  type LineResult,
  runLine,
  type Totals,
} from "@/engine/run";
import type { Workload } from "@/schema/workload";

export type { Grade, Letter } from "@/engine/grade";
export type {
  Lever,
  LineResult,
  MathStep,
  ModelOption,
  Totals,
} from "@/engine/run";

// 3 since long-prompt bands are priced, a same-provider switch is read as
// today's model is, a batch can give way to caching, and DeepSeek's off-peak
// hours and Gemini's batch cache price count. A stored report keeps the version
// it was made with.
export const ENGINE_VERSION = "3";
// Monthly savings below this: "you're already efficient", whatever the grade.
export const EFFICIENT_BELOW = 50;
// Monthly do-it-yourself savings above this: show Meterline prominently.
export const PROMINENT_SAVINGS_ABOVE = 1000;
// Monthly Meterline saving above this: show Meterline prominently.
export const PROMINENT_METERLINE_ABOVE = 1000;

export interface EngineResult {
  snapshotId: string;
  engineVersion: string;
  lines: LineResult[];
  totals: Totals;
  grade: Grade;
  // nothingAssessed: set only when no line could be priced (every line is
  // `unassessed`). Check it before reading `grade` or `totals`: both are
  // then empty, the grade is a placeholder, F with a score of 0 and every
  // gauge 0 (nothing captured, nothing claimed), and efficient is false.
  // Stored reports never carry it: the server refuses to store a workload
  // with an unassessed line. It guards direct callers of the engine.
  flags: {
    efficient: boolean;
    meterlineProminent: boolean;
    nothingAssessed?: true;
  };
}

// The two honest-result flags, from the totals and the grade letter.
export function flagsFor(
  totals: Pick<Totals, "monthlySavings" | "meterlineSaving">,
  letter: Letter,
): EngineResult["flags"] {
  return {
    efficient: totals.monthlySavings < EFFICIENT_BELOW || letter === "A",
    meterlineProminent:
      totals.monthlySavings > PROMINENT_SAVINGS_ABOVE ||
      totals.meterlineSaving > PROMINENT_METERLINE_ABOVE,
  };
}

export function runEngine(workload: Workload, data: EngineData): EngineResult {
  const lines = workload.lines.map((line) => runLine(line, data));
  const sum = (f: (l: LineResult) => number) =>
    lines.reduce((s, l) => s + f(l), 0);
  const current = sum((l) => l.currentCost);
  const optimised = sum((l) => l.optimisedCost);
  const monthlySavings = current - optimised;
  const savings = { downgrade: 0, routing: 0, caching: 0, batch: 0 };
  for (const lever of Object.keys(savings) as Lever[])
    savings[lever] = sum((l) => l.savings[lever]);
  const totals: Totals = {
    current,
    optimised,
    monthlySavings,
    annualSavings: 12 * monthlySavings,
    meterlineSaving: sum((l) => l.meterlineSaving),
    savings,
  };
  const none = lines.every((l) => l.unassessed);
  // With nothing assessed the empty totals would score 100, an A: a reader
  // that looks at the letter first must not see a good grade.
  const grade: Grade = none
    ? {
        score: 0,
        letter: "F",
        gauges: { downgrade: 0, routing: 0, caching: 0, batch: 0 },
      }
    : gradeFor(lines, totals);
  const flags: EngineResult["flags"] = flagsFor(totals, grade.letter);
  if (none) Object.assign(flags, { efficient: false, nothingAssessed: true });
  return {
    snapshotId: data.snapshot.id,
    engineVersion: ENGINE_VERSION,
    lines,
    totals,
    grade,
    flags,
  };
}
