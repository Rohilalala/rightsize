import type { Totals } from "@/engine";
import { formatUsd, isZeroUsd } from "./format";
import { figureSize } from "./view";

// The three headline figures, the annual saving first and largest. Each
// figure sits in its own CSS container and is sized to fit it, so no figure
// can run into the next at any width.
export function Headline({ totals }: { totals: Totals }) {
  const annual = formatUsd(totals.annualSavings);
  const current = formatUsd(totals.current);
  const optimised = formatUsd(totals.optimised);
  const longer = current.length >= optimised.length ? current : optimised;
  const monthly = figureSize(longer, 34);
  return (
    <div className="@container">
      <dl className="grid grid-cols-2 items-end gap-x-6 gap-y-5 @min-[36rem]:grid-cols-[3fr_2fr_2fr]">
        <Figure
          label="Annual savings"
          value={annual}
          size={figureSize(annual, 56)}
          className={`col-span-2 @min-[36rem]:col-span-1 ${isZeroUsd(totals.annualSavings) ? "" : "text-accent"}`}
        />
        <Figure label="Current monthly spend" value={current} size={monthly} />
        <Figure
          label="Optimised monthly spend"
          value={optimised}
          size={monthly}
        />
      </dl>
    </div>
  );
}

function Figure(props: {
  label: string;
  value: string;
  size: string;
  className?: string;
}) {
  return (
    <div className={`@container min-w-0 ${props.className ?? ""}`}>
      <dt className="text-[13px] text-muted">{props.label}</dt>
      <dd
        className="mt-1 whitespace-nowrap font-medium leading-[1.1] tracking-tight tabular-nums"
        style={{ fontSize: props.size }}
      >
        {props.value}
      </dd>
    </div>
  );
}
