import { SpendStrip } from "@/components/motion/SpendStrip";
import type { Lever, Totals } from "@/engine";
import { CostRibbon } from "./CostRibbon";
import { formatPct, formatUsd } from "./format";
import { Money } from "./Money";
import { LEVER_BG, Swatch } from "./Swatch";
import { costPoints, hasLeverSavings, isLever, waterfallBars } from "./view";

// Today's bill cut into what is still paid and what each lever takes off it,
// by the tiles' settled savings, so the parts sum to the bill. The strip is
// decorative; the list under it says every amount and share.
function Split({ totals }: { totals: Totals }) {
  const parts = [
    { key: "kept", name: "Still paid", value: totals.optimised, bg: "bg-ink" },
    ...waterfallBars(totals)
      .filter(isLever)
      .map((b) => ({
        key: b.key,
        name: b.label,
        value: b.value,
        bg: LEVER_BG[b.key as Lever],
      })),
  ];
  const share = (value: number) => {
    const of = value / totals.current;
    return of > 0 && of < 0.005 ? "<1%" : formatPct(of);
  };
  return (
    <div className="mt-4">
      <SpendStrip
        parts={parts.map((p) => ({
          key: p.key,
          value: p.value,
          // LEVER_BG is "bg-<colour name>".
          color: `var(--color-${p.bg.slice(3)})`,
        }))}
      />
      <ul
        aria-label="Today's bill, split"
        className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] max-sm:flex-col"
      >
        {parts.map((p) => (
          <li key={p.key} className="flex flex-wrap items-center gap-x-2">
            <span
              aria-hidden="true"
              className={`size-[9px] rounded-[3px] ${p.bg}`}
            />
            <span className="text-muted">{p.name}</span>
            <span className="tabular-nums">
              {formatUsd(p.value)} a month, {share(p.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The cost ribbon; with no lever saving, one sentence and the table instead.
// The lever gauges are in the summary's lever tiles (Summary.tsx).
export function Waterfall(props: { totals: Totals; idPrefix: string }) {
  const { totals } = props;
  const bars = waterfallBars(totals);
  const saves = hasLeverSavings(totals);
  const points = costPoints(totals);
  return (
    <section
      aria-labelledby={`${props.idPrefix}-waterfall`}
      data-rise=""
      className="arrive [--from:120px] rounded-surface bg-surface p-6 shadow-surface max-[480px]:p-4"
    >
      <h2
        id={`${props.idPrefix}-waterfall`}
        className="text-2xl font-semibold tracking-name"
      >
        Where the savings come from
      </h2>
      {saves ? (
        <>
          <p className="mt-1 text-sm text-muted">
            Monthly spend, then each change in turn. Every step starts where the
            last one ended, so no saving is counted twice.
          </p>
          <Split totals={totals} />
          {/* The ribbon has its own padding; it stops just inside the card's
              hairline. */}
          <div className="-mx-[22px] mt-4 max-[480px]:-mx-[15px]">
            <CostRibbon points={points} />
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">
          No lever lowers this spend, so there is nothing to chart.
        </p>
      )}
      <details className="mt-4">
        <summary className="cursor-pointer py-3 text-sm font-name tracking-name">
          {saves ? "Chart data as a table" : "Savings by lever as a table"}
        </summary>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="border-b border-hairline text-[15px] text-muted">
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                Step
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Amount a month
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Running total
              </th>
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr
                key={b.key}
                className="border-b border-hairline last:border-0"
              >
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  <span className="inline-flex items-center gap-2">
                    {isLever(b) && <Swatch lever={b.key as Lever} />}
                    {b.label}
                  </span>
                </th>
                <td className="py-2 pr-3 text-right">
                  <Money value={b.value} minus={isLever(b)} />
                </td>
                <td className="py-2 text-right">
                  <Money value={b.to} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
