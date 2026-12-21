import type { Figure as Fig } from "./view";

// One headline figure in its own tile. `headline()` (view.ts) picks which
// figure leads (the annual saving from $50/month of savings, today's spend
// below that) and `figureSize()` sizes each to its own column: the figure is
// a CSS container, so none can run past its tile.
export function Figure(props: { figure: Fig; size: string }) {
  const { label, value, accent } = props.figure;
  return (
    <dl className="@container flex h-full min-w-0 flex-col justify-between gap-2">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd
        className={`whitespace-nowrap font-medium leading-[1.1] tracking-figure tabular-nums ${accent ? "text-accent" : ""}`}
        style={{ fontSize: props.size }}
      >
        {value}
      </dd>
    </dl>
  );
}
