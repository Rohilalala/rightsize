import type { Totals } from "@/engine";
import { formatUsd } from "./format";

// The three headline figures. Very large spends step the size down so no
// figure wraps or overflows its column.
export function Headline({ totals }: { totals: Totals }) {
  const figures = [
    ["Current monthly spend", formatUsd(totals.current)],
    ["Optimised monthly spend", formatUsd(totals.optimised)],
    ["Annual savings", formatUsd(totals.annualSavings)],
  ];
  const size = figures.some(([, v]) => v.length > 11)
    ? "text-[22px]/[28px]"
    : "text-[30px]/[36px] sm:text-[40px]/[44px]";
  return (
    <dl className="grid gap-5 sm:grid-cols-3 sm:gap-6">
      {figures.map(([label, value], i) => (
        <div key={label}>
          <dt className="text-[13px] text-muted">{label}</dt>
          <dd
            className={`mt-1 whitespace-nowrap font-mono tabular-nums tracking-tight ${size} ${i === 2 && value !== "$0" ? "text-accent" : ""}`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
