import type { Lever, Totals } from "@/engine";
import { isZeroUsd } from "./format";
import { Gauges } from "./Gauges";
import { Money } from "./Money";
import {
  type Bar,
  barLabel,
  chartSummary,
  hasLeverSavings,
  isLever,
  waterfallBars,
} from "./view";

const none = (b: Bar) => isLever(b) && isZeroUsd(b.value);
const barFill = (b: Bar) => (isLever(b) ? "fill-accent" : "fill-ink");
const textFill = (b: Bar) =>
  none(b) ? "fill-muted" : isLever(b) ? "fill-accent" : "fill-ink";

// Both charts scale with their width; text is 13 units. The upright chart
// shows from a 40rem (640 px) container, so 13 units are at least 11.6 px;
// the sideways one is at most 360 px wide and at least 256 px (a 320 px
// screen), so its 13 units stay between 11.1 and 15.6 px.
const FONT = "text-[13px]";

// Wide: upright bars, value above, name below.
const W = 720;
const TOP = 30;
const BASE = 236;
const SLOT = W / 6;
const BAR = 60;

function Columns({ bars, scale, title }: Chart) {
  const y = (v: number) => BASE - v * scale * (BASE - TOP);
  return (
    <svg
      viewBox={`0 0 ${W} 262`}
      role="img"
      aria-label={title}
      className="hidden w-full @min-[40rem]:block"
    >
      <line x1={0} x2={W} y1={BASE} y2={BASE} className="stroke-control" />
      {bars.map((b, i) => {
        const cx = SLOT * i + SLOT / 2;
        const x = cx - BAR / 2;
        const top = y(Math.max(b.from, b.to));
        return (
          <g key={b.key}>
            {i < bars.length - 1 && (
              <line
                x1={x + BAR}
                x2={x + SLOT}
                y1={y(b.to)}
                y2={y(b.to)}
                strokeDasharray="3 3"
                className="stroke-control"
              />
            )}
            {none(b) ? (
              <line
                x1={x}
                x2={x + BAR}
                y1={top}
                y2={top}
                strokeWidth={1.5}
                className="stroke-muted"
              />
            ) : (
              <rect
                x={x}
                y={top}
                width={BAR}
                height={Math.max(Math.abs(y(b.from) - y(b.to)), 2)}
                className={barFill(b)}
              />
            )}
            <text
              x={cx}
              y={top - 9}
              textAnchor="middle"
              className={`tabular-nums ${FONT} ${textFill(b)}`}
            >
              {barLabel(b)}
            </text>
            <text
              x={cx}
              y={BASE + 20}
              textAnchor="middle"
              className={`fill-muted ${FONT}`}
            >
              {b.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// Narrow: the same chart on its side, one row per bar, so names and values
// each get a full row.
const MW = 300;
const ROW = 34;
const X0 = 96;
const X1 = 190;
const HALF = 8; // half a bar's thickness

function Rows({ bars, scale, title }: Chart) {
  const x = (v: number) => X0 + v * scale * (X1 - X0);
  const mid = (i: number) => ROW * i + ROW / 2;
  return (
    <svg
      viewBox={`0 0 ${MW} ${ROW * bars.length}`}
      role="img"
      aria-label={title}
      className="w-full max-w-[360px] @min-[40rem]:hidden"
    >
      <line
        x1={X0}
        x2={X0}
        y1={0}
        y2={ROW * bars.length}
        className="stroke-control"
      />
      {bars.map((b, i) => {
        const cy = mid(i);
        return (
          <g key={b.key}>
            {i < bars.length - 1 && (
              <line
                x1={x(b.to)}
                x2={x(b.to)}
                y1={cy + HALF}
                y2={mid(i + 1) - HALF}
                strokeDasharray="3 3"
                className="stroke-control"
              />
            )}
            {none(b) ? (
              <line
                x1={x(b.from)}
                x2={x(b.from)}
                y1={cy - HALF}
                y2={cy + HALF}
                strokeWidth={1.5}
                className="stroke-muted"
              />
            ) : (
              <rect
                x={x(Math.min(b.from, b.to))}
                y={cy - HALF}
                width={Math.max(Math.abs(x(b.from) - x(b.to)), 2)}
                height={HALF * 2}
                className={barFill(b)}
              />
            )}
            <text x={0} y={cy + 4.5} className={`fill-muted ${FONT}`}>
              {b.label}
            </text>
            <text
              x={MW}
              y={cy + 4.5}
              textAnchor="end"
              className={`tabular-nums ${FONT} ${textFill(b)}`}
            >
              {barLabel(b)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface Chart {
  bars: Bar[];
  scale: number; // 1 ÷ the largest value, so the current bar is full height
  title: string;
}

// The lever gauges, then the chart; with no lever saving, one sentence and
// the table instead.
export function Waterfall(props: {
  totals: Totals;
  gauges: Record<Lever, number>;
  idPrefix: string;
}) {
  const { totals } = props;
  const bars = waterfallBars(totals);
  const saves = hasLeverSavings(totals);
  const chart: Chart = {
    bars,
    scale: totals.current > 0 ? 1 / totals.current : 0,
    title: chartSummary(bars),
  };
  return (
    <section
      aria-labelledby={`${props.idPrefix}-waterfall`}
      className="@container rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4"
    >
      <h2 id={`${props.idPrefix}-waterfall`} className="text-lg font-semibold">
        Where the savings come from
      </h2>
      {saves ? (
        <>
          <p className="mt-1 text-sm text-muted">
            Monthly spend, then each change in turn. Every step starts where the
            last one ended, so no saving is counted twice.
          </p>
          <div className="mt-6">
            <Gauges gauges={props.gauges} />
          </div>
          <div className="mt-8">
            <Columns {...chart} />
            <Rows {...chart} />
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">
          No lever lowers this spend, so there is nothing to chart.
        </p>
      )}
      <details className="mt-4">
        <summary className="cursor-pointer py-2 text-sm font-medium">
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
                  {b.label}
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
