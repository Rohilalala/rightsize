import type { PriceSnapshot } from "@/data/types";
import {
  EFFICIENT_BELOW,
  type EngineResult,
  type Lever,
  type MathStep,
  PROMINENT_SAVINGS_ABOVE,
  type Totals,
} from "@/engine";
import type { Workload, WorkloadLine } from "@/schema/workload";
import { formatPct, formatUsd, formatUsdShort, isZeroUsd } from "./format";

// Engine lever order, and the names the report uses for them.
export const LEVERS: Lever[] = ["downgrade", "routing", "caching", "batch"];
export const LEVER_NAMES: Record<Lever, string> = {
  downgrade: "Model switch",
  routing: "Routing",
  caching: "Caching",
  batch: "Batch",
};
// Where the result stands; the verdict and the honest block both read it.
// An A can still leave $50/month or more ("nearly"); below an A, the flags
// mark small stakes (under $50/month).
export type Standing = "efficient" | "nearly" | "small-stakes" | "savings";
export function standing({ grade, flags, totals }: EngineResult): Standing {
  if (grade.letter === "A")
    return totals.monthlySavings < EFFICIENT_BELOW ? "efficient" : "nearly";
  return flags.efficient ? "small-stakes" : "savings";
}

// One honest sentence under the grade.
export function verdict(result: EngineResult): string {
  const cut = 100 - result.grade.score;
  const left = formatUsd(result.totals.monthlySavings);
  switch (standing(result)) {
    case "efficient":
      return "Already efficient: there is nothing meaningful left to fix yourself.";
    case "nearly":
      return `Nearly efficient: about ${cut}% of this spend, ${left}/month, is still left to save.`;
    case "small-stakes":
      return `This setup could cost about ${cut}% less, but only ${left}/month is at stake, so it is not worth your time yet.`;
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

export const isLever = (b: Bar) => b.key !== "current" && b.key !== "optimised";

// A bar's value label: "$1,740", "−$1,547", or "—" for a lever that saves
// nothing.
export const barLabel = (b: Bar): string =>
  !isLever(b)
    ? formatUsdShort(b.value)
    : isZeroUsd(b.value)
      ? "—"
      : `−${formatUsdShort(b.value)}`;

// The chart's text alternative.
export const chartSummary = (bars: Bar[]): string =>
  `Waterfall chart of monthly spend: ${bars
    .map((b) =>
      !isLever(b)
        ? `${b.label} ${formatUsd(b.value)} a month`
        : `${b.label} ${isZeroUsd(b.value) ? "saves nothing" : `saves ${formatUsd(b.value)}`}`,
    )
    .join(", ")}.`;

// Whether any lever shows a saving; if none does, there is nothing to chart.
export const hasLeverSavings = (totals: Totals): boolean =>
  LEVERS.some((l) => !isZeroUsd(totals.savings[l]));

// Em per character of a headline figure (Geist Sans 500, tight tracking,
// tabular digits). Measured in Chrome: 0.50–0.53 for real figures, 0.60 for
// "$0"; 0.62 keeps every figure inside its column.
const EM_PER_CHAR = 0.62;
// A headline figure's font size: as large as `max`, but never wider than its
// own column (a CSS container), whatever its length.
export const figureSize = (text: string, max: number): string =>
  `min(${max}px, ${(100 / (EM_PER_CHAR * text.length)).toFixed(2)}cqi)`;

// A source address as a link: only https URLs that parse; null otherwise.
export function sourceLink(
  href: string,
): { host: string; rest: string } | null {
  if (!URL.canParse(href)) return null;
  const url = new URL(href);
  if (url.protocol !== "https:") return null;
  return {
    host: url.hostname,
    rest: `${url.pathname}${url.search}${url.hash}`,
  };
}

// A lever gauge as a 0…1 share; a non-finite gauge reads as fully captured.
export const gaugeShare = (gauge: number): number =>
  Number.isFinite(gauge) ? Math.min(Math.max(gauge, 0), 1) : 1;

// A lever gauge as a percent; null once nothing at all is left, so it never
// reads 100% while a saving remains.
export const capturedPct = (gauge: number): string | null => {
  const g = gaugeShare(gauge);
  return g >= 1 ? null : formatPct(Math.min(g, 0.99));
};

// The workload line a result line came from: the same index if its ID
// matches (IDs can repeat), else the first with that ID.
export const inputFor = (
  workload: Workload,
  lineId: string,
  index: number,
): WorkloadLine | undefined => {
  const at = workload.lines[index];
  return at?.id === lineId ? at : workload.lines.find((l) => l.id === lineId);
};

export const lineTitle = (input: WorkloadLine | undefined, index: number) =>
  input?.label || `Line ${index + 1}`;

export const modelName = (names: Record<string, string>, id: string) =>
  names[id] ?? id;

export const STEP_NAMES: Record<MathStep["step"], string> = {
  baseline: "Today's cost",
  downgrade: "Model switch",
  routing: "Routing",
  caching: "Caching",
  batch: "Batch",
  meterline: "Meterline committed capacity",
};
const STEPS = Object.keys(STEP_NAMES) as MathStep["step"][];

// Every step's formula once per report. The formulas share a closing pricing
// paragraph: it is split off (from the first full sentence the first two
// share) and shown once.
export function formulas(result: EngineResult): {
  shared: string;
  steps: { step: MathStep["step"]; text: string }[];
} {
  const byStep = new Map<MathStep["step"], string>();
  for (const line of result.lines)
    for (const m of line.math)
      if (!byStep.has(m.step)) byStep.set(m.step, m.formula);
  const all = STEPS.flatMap((step) => {
    const text = byStep.get(step);
    return text === undefined ? [] : [{ step, text }];
  });
  const [a = "", b = ""] = all.map((f) => f.text);
  let n = 0;
  while (
    n < a.length &&
    n < b.length &&
    a[a.length - 1 - n] === b[b.length - 1 - n]
  )
    n++;
  const tail = a.slice(a.length - n);
  const start = tail.indexOf(". ");
  const shared = start === -1 ? "" : tail.slice(start + 2);
  if (shared.length < 40) return { shared: "", steps: all };
  return {
    shared,
    steps: all.map(({ step, text }) => ({
      step,
      text: text.endsWith(` ${shared}`)
        ? text.slice(0, -shared.length - 1)
        : text,
    })),
  };
}

export const modelNamesFrom = (
  snapshot: PriceSnapshot,
): Record<string, string> =>
  Object.fromEntries(snapshot.models.map((m) => [m.id, m.name]));
