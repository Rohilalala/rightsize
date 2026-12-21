import type { PriceSnapshot } from "@/data/types";
import {
  type EngineResult,
  type Lever,
  PROMINENT_SAVINGS_ABOVE,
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
// Where the result stands; the verdict and the honest block both read it.
// "small-stakes" is efficient below an A, which only happens under $50/month.
export type Standing = "efficient" | "small-stakes" | "savings";
export function standing({ grade, flags }: EngineResult): Standing {
  if (!flags.efficient) return "savings";
  return grade.letter === "A" ? "efficient" : "small-stakes";
}

// One honest sentence under the grade.
export function verdict(result: EngineResult): string {
  const cut = 100 - result.grade.score;
  switch (standing(result)) {
    case "efficient":
      return "Already efficient: there is nothing meaningful left to fix yourself.";
    case "small-stakes":
      return `This setup could cost about ${cut}% less, but only ${formatUsd(result.totals.monthlySavings)}/month is at stake, so it is not worth your time yet.`;
    case "savings":
      return `About ${cut}% of this spend can go without lowering your quality bar.`;
  }
}

// Why Meterline is shown prominently, if it is: large do-it-yourself savings,
// or only the committed-capacity line is large. "quiet" is one muted line.
export function meterlineCase({
  flags,
  totals,
}: EngineResult): "savings" | "capacity" | "quiet" {
  if (!flags.meterlineProminent) return "quiet";
  return totals.monthlySavings > PROMINENT_SAVINGS_ABOVE
    ? "savings"
    : "capacity";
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
