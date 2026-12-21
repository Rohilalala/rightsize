import type { Totals } from "@/engine";
import { type Figure as Fig, figureSize, headline } from "./view";

// The three headline figures. `headline()` picks the lead: the annual saving
// from $50/month of savings, today's spend below that. Each figure sits in its
// own CSS container and is sized to fit it, so none can run into the next.
export function Headline({ totals }: { totals: Totals }) {
  const { hero, pair } = headline(totals);
  const longer = pair.reduce(
    (a, b) => (b.value.length > a.length ? b.value : a),
    "",
  );
  const small = figureSize(longer, 34);
  return (
    <div className="@container">
      <dl className="grid grid-cols-2 items-end gap-x-6 gap-y-5 @min-[36rem]:grid-cols-[3fr_2fr_2fr]">
        <Figure
          figure={hero}
          size={figureSize(hero.value, 56)}
          className="col-span-2 @min-[36rem]:col-span-1"
        />
        {pair.map((f) => (
          <Figure key={f.label} figure={f} size={small} />
        ))}
      </dl>
    </div>
  );
}

function Figure(props: { figure: Fig; size: string; className?: string }) {
  const { label, value, accent } = props.figure;
  return (
    <div className={`@container min-w-0 ${props.className ?? ""}`}>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd
        className={`mt-1 whitespace-nowrap font-medium leading-[1.1] tracking-figure tabular-nums ${accent ? "text-accent" : ""}`}
        style={{ fontSize: props.size }}
      >
        {value}
      </dd>
    </div>
  );
}
