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
import { formatPct, formatUsd, isZeroUsd } from "./format";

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

// One honest sentence under the grade. The score is rounded, so a cut that
// rounds to 0% while money is still left reads "under 1%".
// "savings": the model switch moves requests only to a model that meets the
// line's quality, or keeps today's model (engine/select.ts `candidates`,
// engine/run.ts). Routing sends the easy share to the cheapest model rated
// "cheapest that works" or better: within a "cheapest that works" line's bar,
// possibly below a "good enough" line's, and a "frontier" line never routes.
// So the routing exception is added only when a line that routes asks for
// more than "cheapest that works" (or its input cannot be found).
export function verdict(result: EngineResult, workload: Workload): string {
  const { grade, totals } = result;
  const cut = 100 - grade.score;
  const pct =
    cut === 0 && !isZeroUsd(totals.monthlySavings)
      ? "under 1%"
      : `about ${cut}%`;
  const left = formatUsd(totals.monthlySavings);
  switch (standing(result)) {
    case "efficient":
      return "Already efficient: there is nothing meaningful left to fix yourself.";
    case "nearly":
      return `Nearly efficient: ${pct} of this spend, ${left}/month, is still left to save.`;
    case "small-stakes":
      return `This setup could cost ${pct} less, but only ${left}/month is at stake, so it is not worth your time yet.`;
    case "savings": {
      const routesBelow = result.lines.some(
        (line, i) =>
          line.routedModelId !== null &&
          inputFor(workload, line.lineId, i)?.quality !== "cheapest",
      );
      return `${pct.charAt(0).toUpperCase()}${pct.slice(1)} of this spend can go without moving any request to a model below the quality you asked for${routesBelow ? ", apart from easy requests that routing sends to a cheaper one" : ""}.`;
    }
  }
}

// Why Meterline is shown prominently, if it is. "capacity" (committed
// capacity is the lever left) only when the setup is already efficient or
// nearly so and do-it-yourself savings are not large; otherwise there are
// changes to make and "savings" applies. "quiet" is one muted line.
export function meterlineCase(
  result: EngineResult,
): "savings" | "capacity" | "quiet" {
  if (!result.flags.meterlineProminent) return "quiet";
  const fixed = ["efficient", "nearly"].includes(standing(result));
  return fixed && result.totals.monthlySavings <= PROMINENT_SAVINGS_ABOVE
    ? "capacity"
    : "savings";
}

// One decision for the report's lead links and the form under it: the
// price-drop form, and the efficient block with its "Tell me when prices
// drop" link, unless there are savings to make; the call checkbox, and the
// Meterline block's "Book a call" button, when Meterline is shown.
export type LeadPlan =
  | { variant: "save_report"; offerCall: boolean }
  | {
      variant: "price_alert";
      offerCall: boolean;
      standing: Exclude<Standing, "savings">;
    };
export function leadFormFor(result: EngineResult): LeadPlan {
  const stands = standing(result);
  const offerCall = meterlineCase(result) !== "quiet";
  return stands === "savings"
    ? { variant: "save_report", offerCall }
    : { variant: "price_alert", offerCall, standing: stands };
}

export interface Figure {
  label: string;
  value: string;
  accent: boolean;
}

// The headline figures: from $50/month of savings, the annual saving leads in
// the accent colour; below that, today's spend leads and all three stay ink.
export function headline(totals: Totals): { hero: Figure; pair: Figure[] } {
  const current = {
    label: "Current monthly spend",
    value: formatUsd(totals.current),
    accent: false,
  };
  const optimised = {
    label: "Optimised monthly spend",
    value: formatUsd(totals.optimised),
    accent: false,
  };
  const annual = (accent: boolean) => ({
    label: "Annual savings",
    value: formatUsd(totals.annualSavings),
    accent: accent && !isZeroUsd(totals.annualSavings),
  });
  return totals.monthlySavings < EFFICIENT_BELOW
    ? { hero: current, pair: [optimised, annual(false)] }
    : { hero: annual(true), pair: [current, optimised] };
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

// The cost ribbon's points: today, then the monthly cost after each lever in
// turn (the waterfall's running total). A lever that saves nothing keeps its
// point, level with the one before.
const AFTER: Record<Lever, string> = {
  downgrade: "After model switch",
  routing: "After routing",
  caching: "After caching",
  batch: "After batch",
};
export function costPoints(totals: Totals): { label: string; value: number }[] {
  const bars = waterfallBars(totals);
  return [
    { label: "Today", value: totals.current },
    ...LEVERS.map((lever) => ({
      label: AFTER[lever],
      value: bars.find((b) => b.key === lever)?.to ?? totals.current,
    })),
  ];
}

// Whether any lever shows a saving; if none does, there is nothing to chart.
export const hasLeverSavings = (totals: Totals): boolean =>
  LEVERS.some((l) => !isZeroUsd(totals.savings[l]));

// Em per character of a headline figure (Geist Sans 500, −0.03em tracking,
// tabular digits). Re-measured in Chrome for the dark restyle: 0.50–0.53 for
// most figures, 0.59 for "$543", 0.60 for "$0"; 0.62 keeps every figure
// inside its column.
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

// What a lever's own step removed, over the whole report: on each line the
// cost entering the step minus the cost after it (the math trail's
// costBefore and cost, never below 0 on a line), summed, ÷ the cost entering
// it. The tile's dollars stay the engine's settled saving, which can be
// smaller where part of the step pays for a costlier model switch
// (`paysForSwitch`). A switch that raised the cost at its own step, paid back
// by later levers (the engine recommends no other kind), is
// "costlier-switch". A stored report whose steps carry no costs falls back to
// saving ÷ cost entering. A share that rounds to 0% or 100% reads "under 1%"
// or "over 99%"; null when the step removed nothing.
export type LeverCut =
  | { kind: "cut"; share: number; pct: string; paysForSwitch: boolean }
  | { kind: "costlier-switch" }
  | null;
export function leverCut(result: EngineResult, lever: Lever): LeverCut {
  const saving = result.totals.savings[lever];
  const entering = result.lines.reduce((s, l) => s + l.costEntering[lever], 0);
  const steps = result.lines.map((l) => {
    const step = l.math.find((m) => m.step === lever);
    const before = step?.inputs.costBefore;
    const after = step?.inputs.cost;
    if (!step) return { drop: 0, raised: false, switched: false };
    if (typeof before !== "number" || typeof after !== "number") return null;
    return {
      drop: Math.max(before - after, 0),
      raised: after > before,
      switched: l.recommendedModelId !== l.currentModelId,
    };
  });
  const known = steps.every((s) => s !== null);
  const drop = known
    ? steps.reduce((sum, s) => sum + (s?.drop ?? 0), 0)
    : saving;
  if (isZeroUsd(drop))
    return lever === "downgrade" &&
      isZeroUsd(saving) &&
      steps.some((s) => s?.raised && s.switched)
      ? { kind: "costlier-switch" }
      : null;
  const share = entering > 0 ? Math.min(Math.max(drop / entering, 0), 1) : 0;
  const rounded = Math.round(share * 100);
  const pct =
    rounded === 0
      ? "under 1%"
      : rounded === 100 && share < 1
        ? "over 99%"
        : `${rounded}%`;
  return {
    kind: "cut",
    share,
    pct,
    paysForSwitch: known && drop - saving > 0.005,
  };
}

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
  shared: string[]; // the shared pricing, one sentence (term) each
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
  if (shared.length < 40) return { shared: [], steps: all };
  return {
    shared: shared.split(/(?<=\.) (?=[A-Z])/),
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
