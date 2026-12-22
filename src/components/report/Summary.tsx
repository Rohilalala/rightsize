import type { ReactNode } from "react";
import { Bento } from "@/components/Bento";
import { MorphBar } from "@/components/motion/MorphBar";
import { RollingNumber } from "@/components/motion/RollingNumber";
import type { EngineResult, Lever } from "@/engine";
import type { Workload } from "@/schema/workload";
import { formatUsd, isZeroUsd } from "./format";
import { GradeBadge } from "./GradeBadge";
import { Figure } from "./Headline";
import { Money } from "./Money";
import { LEVER_BG, LEVER_TEXT } from "./Swatch";
import {
  figureSize,
  headline,
  INTRO_MS,
  LEVER_NAMES,
  LEVERS,
  leverCut,
  verdict,
} from "./view";

// MagicBento's cards set `user-select: none`; people copy figures from a
// report, so every tile's content can be selected again.
// `wide` marks a tile that spans the grid's width on a phone, where the rest
// sit two to a row (app/globals.css finds it with :has([data-wide])).
const tile = (content: ReactNode, wide = false, lever?: Lever) => (
  <div
    data-lever={lever}
    data-wide={wide ? "" : undefined}
    className="flex h-full min-h-0 flex-col select-text"
  >
    {content}
  </div>
);

// A lever: its name in its colour, what it still saves a month (the engine's
// settled saving, so the four tiles sum to the total), and a thin track (the
// meter's) filled to the share of the cost reaching its step that the step
// changes, by one rule for every lever (leverCut in view.ts): "Cuts N% of
// the cost at this step"; a step that costs more says later steps pay it
// back, and the step that pays part of it back says so; a step that changes
// nothing shows an empty track and "Nothing left to gain".
function LeverTile(props: {
  lever: Lever;
  saving: number;
  cut: ReturnType<typeof leverCut>;
  // The switch is recommended though its own step changes no cost.
  usedLater?: boolean;
}) {
  const { lever, saving, cut } = props;
  // Sized to the tile like the headline figures, so a long saving fits a
  // phone's half-width tile.
  const figure = isZeroUsd(saving) ? "—" : formatUsd(saving);
  return (
    <>
      <p className={`text-sm font-name tracking-name ${LEVER_TEXT[lever]}`}>
        {LEVER_NAMES[lever]}
      </p>
      <p className="mt-3 text-xs text-muted">Still to save</p>
      <p className="@container flex flex-wrap items-baseline font-medium tracking-figure tabular-nums">
        <span
          className="whitespace-nowrap leading-[1.2]"
          style={{ fontSize: figureSize(figure, 34) }}
        >
          {isZeroUsd(saving) ? (
            <Money value={saving} saving />
          ) : (
            <RollingNumber value={figure} intro="load" delay={INTRO_MS + 100} />
          )}
        </span>
        {!isZeroUsd(saving) && (
          <span className="text-sm font-normal text-muted">/month</span>
        )}
      </p>
      <MorphBar
        className="mt-3 h-[5px]"
        intro="load"
        delay={INTRO_MS + 200}
        total={1}
        segments={[
          {
            key: lever,
            value: cut?.kind === "cut" ? cut.share : 0,
            className: LEVER_BG[lever],
          },
        ]}
      />

      <p className="mt-2 text-xs text-muted">
        {cut === null ? (
          props.usedLater ? (
            "Saves nothing by itself; a later step uses it."
          ) : (
            "Nothing left to gain"
          )
        ) : cut.kind === "costs-more" ? (
          "This step costs more here; later steps pay it back."
        ) : (
          <>
            Cuts <span className="font-mono tabular-nums">{cut.pct}</span> of
            the cost at this step
          </>
        )}
      </p>
      {cut?.kind === "cut" && cut.paysForEarlier && (
        <p className="mt-1 text-xs text-muted">
          Part of this pays for an earlier step that cost more.
        </p>
      )}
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
  const small = figureSize(longer, 48);
  return (
    <div className="depth-summary">
      <Bento
        columns={4}
        rowHeight={220}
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
              true,
            ),
          },
          {
            id: "hero",
            colSpan: 2,
            content: tile(
              <Figure figure={hero} size={figureSize(hero.value, 104)} />,
              true,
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
                cut={leverCut(result, lever)}
                usedLater={
                  lever === "downgrade" &&
                  result.lines.some(
                    (l) =>
                      l.recommendedModelId !== l.currentModelId &&
                      !isZeroUsd(l.currentCost - l.optimisedCost),
                  )
                }
              />,
              false,
              lever,
            ),
          })),
        ]}
      />
    </div>
  );
}
