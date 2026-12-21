import type { PriceSnapshot } from "@/data/types";
import {
  EFFICIENT_BELOW,
  type EngineResult,
  type Letter,
  type Lever,
  type Totals,
} from "@/engine";
import { formatPct, formatUsd } from "./format";

// Engine lever order, and the names the report uses for them.
export const LEVERS: Lever[] = ["downgrade", "routing", "caching", "batch"];
export const LEVER_NAMES: Record<Lever, string> = {
  downgrade: "Model switch",
  routing: "Routing",
  caching: "Caching",
  batch: "Batch",
};
// Grades below B: shown in warning or danger colours.
const LOW: Letter[] = ["C", "D", "F"];

// One honest sentence under the grade.
export function verdict({ grade, flags, totals }: EngineResult): string {
  const small = flags.efficient && totals.monthlySavings < EFFICIENT_BELOW;
  if (small && LOW.includes(grade.letter))
    return `This setup is inefficient, but only ${formatUsd(totals.monthlySavings)}/month is at stake, so it is not worth your time yet.`;
  if (grade.letter === "A" || small)
    return "Already efficient: there is nothing meaningful left to fix yourself.";
  return `About ${100 - grade.score}% of this spend can go without lowering your quality bar.`;
}

export interface Bar {
  key: "current" | Lever | "optimised";
  label: string;
  from: number;
  to: number;
  value: number;
}

// Current, each lever falling from the running total, then optimised.
export function waterfallBars(totals: Totals): Bar[] {
  let running = totals.current;
  const levers = LEVERS.map((key): Bar => {
    const value = totals.savings[key];
    const from = running;
    running -= value;
    return { key, label: LEVER_NAMES[key], from, to: running, value };
  });
  return [
    {
      key: "current",
      label: "Current",
      from: 0,
      to: totals.current,
      value: totals.current,
    },
    ...levers,
    {
      key: "optimised",
      label: "Optimised",
      from: 0,
      to: totals.optimised,
      value: totals.optimised,
    },
  ];
}

// A lever gauge (0…1) as a percent; null once nothing at all is left, so it
// never reads 100% while a saving remains.
export const capturedPct = (gauge: number): string | null =>
  gauge >= 1 ? null : formatPct(Math.min(gauge, 0.99));

export const modelNamesFrom = (
  snapshot: PriceSnapshot,
): Record<string, string> =>
  Object.fromEntries(snapshot.models.map((m) => [m.id, m.name]));
