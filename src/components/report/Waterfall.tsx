import type { Totals } from "@/engine";
import { formatUsd } from "./format";
import { Money } from "./Money";
import { type Bar, waterfallBars } from "./view";

const compact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
// Chart labels only: from $10M, "$12.3M", so labels never run into each other.
const money = (v: number) =>
  Math.abs(v) >= 1e7 ? compact.format(v) : formatUsd(v);
const isLever = (b: Bar) => b.key !== "current" && b.key !== "optimised";
const none = (b: Bar) => isLever(b) && formatUsd(b.value) === "$0";
const label = (b: Bar) =>
  none(b) ? "—" : isLever(b) ? `−${money(b.value)}` : money(b.value);
const barFill = (b: Bar) => (isLever(b) ? "fill-accent" : "fill-ink");
const textFill = (b: Bar) =>
  none(b) ? "fill-muted" : isLever(b) ? "fill-accent" : "fill-ink";
const spoken = (b: Bar) =>
  isLever(b)
    ? `${b.label} ${none(b) ? "saves nothing" : `saves ${formatUsd(b.value)}`}`
    : `${b.label} ${formatUsd(b.value)} a month`;

// Wide screens: upright bars, value above, name below.
const W = 800;
const TOP = 34;
const BASE = 262;
const SLOT = W / 6;
const BAR = 64;

function Columns({ bars, scale, title }: Chart) {
  const y = (v: number) => BASE - v * scale * (BASE - TOP);
  return (
    <svg
      viewBox={`0 0 ${W} 300`}
      role="img"
      aria-label={title}
      className="hidden w-full sm:block"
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
              y={top - 10}
              textAnchor="middle"
              className={`font-mono text-[14px] tabular-nums ${textFill(b)}`}
            >
              {label(b)}
            </text>
            <text
              x={cx}
              y={BASE + 24}
              textAnchor="middle"
              className="fill-muted text-[14px]"
            >
              {b.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// Narrow screens: the same chart on its side, one row per bar, so the names
// and values each get a full row instead of a sixth of the width.
const MW = 340;
const ROW = 36;
const X0 = 98;
const X1 = 232;
const HALF = 8; // half a bar's thickness

function Rows({ bars, scale, title }: Chart) {
  const x = (v: number) => X0 + v * scale * (X1 - X0);
  const mid = (i: number) => ROW * i + ROW / 2;
  return (
    <svg
      viewBox={`0 0 ${MW} ${ROW * bars.length}`}
      role="img"
      aria-label={title}
      className="w-full sm:hidden"
    >
      <line
        x1={X0}
        x2={X0}
        y1={0}
        y2={ROW * bars.length}
        className="stroke-control"
      />
      {bars.map((b, i) => {
        const left = x(Math.min(b.from, b.to));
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
                x={left}
                y={cy - HALF}
                width={Math.max(Math.abs(x(b.from) - x(b.to)), 2)}
                height={HALF * 2}
                className={barFill(b)}
              />
            )}
            <text x={0} y={cy + 5} className="fill-muted text-[13px]">
              {b.label}
            </text>
            <text
              x={MW}
              y={cy + 5}
              textAnchor="end"
              className={`font-mono text-[13px] tabular-nums ${textFill(b)}`}
            >
              {label(b)}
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

export function Waterfall({ totals }: { totals: Totals }) {
  const bars = waterfallBars(totals);
  const chart: Chart = {
    bars,
    scale: totals.current > 0 ? 1 / totals.current : 0,
    title: `Waterfall chart of monthly spend: ${bars.map(spoken).join(", ")}.`,
  };
  return (
    <section
      aria-labelledby="report-waterfall"
      className="rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4"
    >
      <h2 id="report-waterfall" className="text-lg font-semibold">
        Where the savings come from
      </h2>
      <p className="mt-1 text-sm text-muted">
        Monthly spend, then each change in turn. Every step starts where the
        last one ended, so no saving is counted twice.
      </p>
      <div className="mt-6">
        <Columns {...chart} />
        <Rows {...chart} />
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer py-2 text-sm font-medium">
          Chart data as a table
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
