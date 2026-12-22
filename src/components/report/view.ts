import { engineData } from "@/data";
import type { ModelPrice, PriceSnapshot } from "@/data/types";
import {
  EFFICIENT_BELOW,
  type EngineResult,
  type Lever,
  type MathStep,
  PROMINENT_SAVINGS_ABOVE,
  type Totals,
} from "@/engine";
import { ending } from "@/engine/select";
import { percentOf } from "@/schema/figures";
import type { Workload, WorkloadLine } from "@/schema/workload";
import { formatUsd, isZeroUsd } from "./format";

// When the summary's own motion starts: after its tiles have risen in.
export const INTRO_MS = 450;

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

// One line of the grade tile at 820 px, after the longest verdict.
const BRIEF = 45;
function briefChange(
  changing: { m: ModelPrice; kept: boolean; what: string }[],
  allEnding: boolean,
): string {
  const [first] = changing;
  if (changing.length === 1) {
    const { m, kept, what } = first;
    if (m.retired)
      return `${m.name} is retired: ${kept ? "replace it" : "switch"} now.`;
    return m.retiresOn ? `${m.name} ${what}.` : `${m.name} gets ${what}.`;
  }
  const how = allEnding ? "ending" : "changing";
  const names = `${new Intl.ListFormat("en").format(changing.map(({ m }) => m.name))} are ${how}.`;
  return names.length <= BRIEF
    ? names
    : `${changing.length} of your models are ${how}: see below.`;
}

// Today's model on each line, where its provider is ending it (or, on a line
// that keeps it, is about to charge more): "nothing to change" would then be
// untrue. One sentence naming them, or null when none is. `brief` is for the
// grade tile, which has room for a short one only.
export function changeComing(
  result: EngineResult,
  brief = false,
): string | null {
  // Model ID → whether any line keeps it.
  const today = new Map<string, boolean>();
  for (const l of result.lines)
    today.set(
      l.currentModelId,
      today.get(l.currentModelId) === true ||
        l.recommendedModelId === l.currentModelId,
    );
  const changing = engineData.snapshot.models.flatMap((m) => {
    const kept = today.get(m.id);
    if (kept === undefined) return [];
    if (ending(m))
      return [
        {
          m,
          kept,
          what: m.retired ? "already retired" : `shuts down on ${m.retiresOn}`,
        },
      ];
    // A price change matters only to a line that stays on the model.
    const from = m.priceChange?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    return kept && m.priceChange
      ? [{ m, kept, what: `dearer on ${from}` }]
      : [];
  });
  const [first] = changing;
  if (!first) return null;
  const allEnding = changing.every(({ m }) => ending(m));
  if (brief) return briefChange(changing, allEnding);
  if (changing.length === 1) {
    const { m, kept } = first;
    const replace = "pick its replacement now";
    if (m.retired)
      return `${m.name} has already been retired by its provider, so ${kept ? replace : "make the switch now"}.`;
    if (m.retiresOn)
      return `${m.name} shuts down on ${m.retiresOn}, so ${kept ? replace : "make the switch before then"}.`;
    return m.priceChange ?? null;
  }
  const names = new Intl.ListFormat("en").format(
    changing.map(({ m, what }) => `${m.name} (${what})`),
  );
  if (!allEnding) return `${names} are changing, so plan ahead now.`;
  return changing.every(({ kept }) => kept)
    ? `${names} are going away, so pick their replacements now.`
    : `${names} are going away, so plan their replacements now.`;
}

// Whether some line keeps a model that is ending.
export const keepsEnding = (result: EngineResult): boolean =>
  result.lines.some(
    (l) =>
      l.recommendedModelId === l.currentModelId &&
      engineData.snapshot.models.some(
        (m) => m.id === l.currentModelId && ending(m),
      ),
  );

// One honest sentence under the grade. The score is rounded, so a cut that
// rounds to 0% while money is still left reads "under 1%".
// "savings": the model switch moves requests only to a model that meets the
// line's quality, or keeps today's model (engine/select.ts `candidates`,
// engine/run.ts). Routing sends the easy share to the cheapest model rated
// "cheapest that works" or better: within a "cheapest that works" line's bar,
// possibly below a "good enough" line's, and a "frontier" line never routes.
// So the routing exception is added only when a line that routes asks for
// more than "cheapest that works" (or its input cannot be found). The other
// exception is a line whose older, unrated model moves to its own newer
// version (`newerVersion`).
// Whether the report leaves money on the table, as the page writes money.
export const savingsLeft = ({ totals }: EngineResult): boolean =>
  !isZeroUsd(totals.monthlySavings);

// A change that is coming is named once: by the block under the summary where
// there is one, else at the end of the verdict.
export function verdict(result: EngineResult, workload: Workload): string {
  const { grade, totals } = result;
  const cut = 100 - grade.score;
  // The score is rounded: never claim nothing, or all of it, when some is left
  // or some is still paid.
  const pct =
    cut === 0 && !isZeroUsd(totals.monthlySavings)
      ? "under 1%"
      : cut === 100 && !isZeroUsd(totals.optimised)
        ? "over 99%"
        : `about ${cut}%`;
  const left = formatUsd(totals.monthlySavings);
  const coming = changeComing(result);
  const also = coming ? " A change is coming." : "";
  switch (standing(result)) {
    case "efficient":
      if (coming && savingsLeft(result))
        return "Little to save, and a change is coming.";
      return coming
        ? "Nothing to save, but a change is coming."
        : "Already efficient: there is nothing meaningful left to fix yourself.";
    case "nearly":
      return `Nearly efficient: ${pct} of this spend, ${left}/month, is still left to save.${also}`;
    case "small-stakes":
      return `This setup could cost ${pct} less, but only ${left}/month is at stake${coming ? "." : ", so it is not worth your time yet."}${also}`;
    case "savings": {
      const routesBelow = result.lines.some(
        (line, i) =>
          line.routedModelId !== null &&
          inputFor(workload, line.lineId, i)?.quality !== "cheapest",
      );
      // With a change to name, the same facts in fewer words: the grade tile
      // has one line to spare at 820 px.
      const apart = [
        ...(result.lines.some((l) => l.newerVersion)
          ? [
              coming
                ? "an older model's move to its newer version"
                : "an older model moving to its own newer version",
            ]
          : []),
        ...(routesBelow
          ? [
              coming
                ? "easy requests routed to a cheaper one"
                : "easy requests that routing sends to a cheaper one",
            ]
          : []),
      ].join(" and ");
      const how = coming
        ? "without dropping below the quality you asked for"
        : "without moving any request to a model below the quality you asked for";
      return `${pct.charAt(0).toUpperCase()}${pct.slice(1)} of this spend can go ${how}${apart ? `, apart from ${apart}` : ""}.${coming ? ` ${changeComing(result, true)}` : ""}`;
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

// What a lever's step did, over the whole report, by one rule for every
// lever: E is the cost entering the step and A the cost after it, summed over
// lines (from the math trail's costBefore and cost; A = E on a line where the
// step changes nothing or has no step). E − A > 0: the step cuts
// (E − A) ÷ E, "under 1%" or "over 99%" at the ends, and `paysForEarlier`
// when that net cut is more than the tile's settled saving (part of it pays
// back an earlier step that cost more). E − A < 0 on a step applied on some
// line: "costs-more", paid back by later steps (the engine keeps no other
// kind). Otherwise null. A stored report whose steps carry no costs falls
// back to saving ÷ cost entering and none of the new states.
export type LeverCut =
  | { kind: "cut"; share: number; pct: string; paysForEarlier: boolean }
  | { kind: "costs-more" }
  | null;
export function leverCut(result: EngineResult, lever: Lever): LeverCut {
  const saving = result.totals.savings[lever];
  const steps = result.lines.map((l) => {
    const step = l.math.find((m) => m.step === lever);
    if (!step) {
      const entering = l.costEntering[lever];
      return { entering, after: entering, applied: false };
    }
    const { costBefore, cost, applied } = step.inputs;
    if (typeof costBefore !== "number" || typeof cost !== "number") return null;
    return { entering: costBefore, after: cost, applied: applied === "yes" };
  });
  if (steps.some((s) => s === null)) {
    const entering = result.lines.reduce(
      (sum, l) => sum + l.costEntering[lever],
      0,
    );
    if (isZeroUsd(saving)) return null;
    const share = entering > 0 ? Math.min(saving / entering, 1) : 0;
    return { kind: "cut", share, pct: percentOf(share), paysForEarlier: false };
  }
  const known = steps.filter((s) => s !== null);
  const entering = known.reduce((sum, s) => sum + s.entering, 0);
  const net = entering - known.reduce((sum, s) => sum + s.after, 0);
  if (isZeroUsd(net)) return null;
  if (net < 0)
    return known.some((s) => s.applied) ? { kind: "costs-more" } : null;
  const share = entering > 0 ? Math.min(net / entering, 1) : 0;
  return {
    kind: "cut",
    share,
    pct: percentOf(share),
    paysForEarlier: net - saving > 0.005,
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
