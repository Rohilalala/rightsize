import type { Lever, Totals } from "@/engine";
import { CostRibbon } from "./CostRibbon";
import { Money } from "./Money";
import { Swatch } from "./Swatch";
import { costPoints, hasLeverSavings, isLever, waterfallBars } from "./view";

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
            <tr className="border-b border-hairline text-[13px] text-muted">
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
