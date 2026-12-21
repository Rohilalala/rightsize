import type { Lever, LineResult, Totals } from "@/engine/run";

export type Letter = "A" | "B" | "C" | "D" | "F";
export interface Grade {
  score: number; // 0–100: optimised spend as a share of current spend
  letter: Letter;
  gauges: Record<Lever, number>; // 0…1: share of each lever already captured
}

export function letterFor(score: number): Letter {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 55) return "C";
  if (score >= 35) return "D";
  return "F";
}

export function gradeFor(lines: LineResult[], totals: Totals): Grade {
  const score =
    totals.current === 0
      ? 100
      : Math.round((100 * totals.optimised) / totals.current);
  const gauges = { ...totals.savings };
  for (const lever of Object.keys(gauges) as Lever[]) {
    const entering = lines.reduce((s, l) => s + l.costEntering[lever], 0);
    const g = entering === 0 ? 1 : 1 - totals.savings[lever] / entering;
    gauges[lever] = Math.min(Math.max(g, 0), 1);
  }
  return { score, letter: letterFor(score), gauges };
}
