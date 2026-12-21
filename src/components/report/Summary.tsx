import type { ReactNode } from "react";
import { Bento } from "@/components/Bento";
import type { EngineResult, Lever } from "@/engine";
import type { Workload } from "@/schema/workload";
import { isZeroUsd } from "./format";
import { GradeBadge } from "./GradeBadge";
import { Figure } from "./Headline";
import { Money } from "./Money";
import { LEVER_BG, LEVER_TEXT } from "./Swatch";
import {
  capturedPct,
  figureSize,
  gaugeShare,
  headline,
  LEVER_NAMES,
  LEVERS,
  verdict,
} from "./view";

// MagicBento's cards set `user-select: none`; people copy figures from a
// report, so every tile's content can be selected again.
const tile = (content: ReactNode) => (
  <div className="flex h-full min-h-0 flex-col select-text">{content}</div>
);

// A lever: its name in its colour, what is still to save with it a month,
// and how much of it is already captured, as the meter's thin track. Each
// number has its own words ("Still to save", "13% already captured", the old
// gauges' phrase), so the share never reads as a share of the dollars; the
// track only shows it.
function LeverTile(props: { lever: Lever; saving: number; gauge: number }) {
  const { lever, saving, gauge } = props;
  const pct = capturedPct(gauge);
  return (
    <>
      <p className={`text-sm font-name tracking-name ${LEVER_TEXT[lever]}`}>
        {LEVER_NAMES[lever]}
      </p>
      <p className="mt-auto text-xs text-muted">Still to save</p>
      <p className="text-2xl font-medium tracking-figure tabular-nums">
        <Money value={saving} saving />
        {!isZeroUsd(saving) && (
          <span className="text-sm font-normal text-muted">/month</span>
        )}
      </p>
      <div
        aria-hidden="true"
        className="mt-3 h-[5px] overflow-hidden rounded-[5px] bg-hairline"
      >
        <div
          className={`h-full rounded-[inherit] ${LEVER_BG[lever]}`}
          style={{ width: `${gaugeShare(gauge) * 100}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        {pct === null ? (
          "Nothing left to gain"
        ) : (
          <>
            <span className="font-mono tabular-nums">{pct}</span> already
            captured
          </>
        )}
      </p>
    </>
  );
}

// The report's summary as a MagicBento grid: the grade dial (2 × 2), the
// three headline figures (the lead one 2 wide), then one tile per lever.
// Four columns from a 636 px grid, two from 412 px, one below that (where
// tiles take their content's height; app/globals.css).
export function Summary(props: {
  result: EngineResult;
  workload: Workload;
  idPrefix: string;
}) {
  const { result, idPrefix } = props;
  const { totals, grade } = result;
  const { hero, pair } = headline(totals);
  const longer = pair.reduce(
    (a, b) => (b.value.length > a.length ? b.value : a),
    "",
  );
  const small = figureSize(longer, 34);
  return (
    <Bento
      columns={4}
      rowHeight={200}
      items={[
        {
          id: "grade",
          colSpan: 2,
          rowSpan: 2,
          content: tile(
            <GradeBadge
              grade={grade}
              verdict={verdict(result, props.workload)}
              idPrefix={idPrefix}
            />,
          ),
        },
        {
          id: "hero",
          colSpan: 2,
          content: tile(
            <Figure figure={hero} size={figureSize(hero.value, 56)} />,
          ),
        },
        ...pair.map((f) => ({
          id: f.label,
          content: tile(<Figure figure={f} size={small} />),
        })),
        ...LEVERS.map((lever) => ({
          id: lever,
          content: tile(
            <LeverTile
              lever={lever}
              saving={totals.savings[lever]}
              gauge={grade.gauges[lever]}
            />,
          ),
        })),
      ]}
    />
  );
}
