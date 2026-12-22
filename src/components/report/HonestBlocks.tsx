import { METERLINE_DISCOUNT } from "@/data/defaults";
import { keepDates } from "./dates";
import { formatPct, formatUsd } from "./format";
import type { meterlineCase, Standing } from "./view";

// MeterlineBlock and EfficientBlock: the two honest-result messages. Either,
// both, or neither can show.

const EFFICIENT: Record<
  Exclude<Standing, "savings">,
  { title: string; body: string }
> = {
  efficient: {
    title: "Already efficient",
    body: "Nothing in this setup needs changing today.",
  },
  nearly: {
    title: "Nearly efficient",
    body: "What is left is in the lines below.",
  },
  "small-stakes": {
    title: "Not worth your time yet",
    body: "The changes below are real but small.",
  },
};

// Titles where a model is ending or getting dearer.
const COMING_TITLES: Record<Exclude<Standing, "savings">, string> = {
  efficient: "Nothing to save, but a change is coming",
  nearly: "Nearly efficient, and a change is coming",
  "small-stakes": "Small savings, but a change is coming",
};

export function EfficientBlock(props: {
  standing: Exclude<Standing, "savings">;
  coming?: string | null; // view.ts changeComing
  left?: boolean; // view.ts savingsLeft
  idPrefix: string;
}) {
  const { coming } = props;
  let { title, body } = EFFICIENT[props.standing];
  if (coming) {
    title =
      props.standing === "efficient" && props.left
        ? "Little to save, and a change is coming"
        : COMING_TITLES[props.standing];
    // "Nothing needs changing" would be untrue; the other bodies stay true.
    body =
      props.standing === "efficient"
        ? coming
        : props.standing === "nearly"
          ? `${body} ${coming}`
          : `${coming} ${body}`;
  }
  return (
    <section
      aria-labelledby={`${props.idPrefix}-efficient`}
      data-rise=""
      className="arrive [--from:80px] rounded-surface p-6 ring-1 ring-inset ring-teal max-[480px]:p-4"
    >
      <h2
        id={`${props.idPrefix}-efficient`}
        className="text-2xl font-semibold tracking-name"
      >
        {title}
      </h2>
      <p className="mt-2">
        {keepDates(body)} Prices change often. Below you can leave a request to
        be told when they drop for the models you use; those emails are not
        automated yet.
      </p>
      <a
        href={`#${props.idPrefix}-save`}
        className="mt-3 inline-flex min-h-11 items-center font-name tracking-name underline underline-offset-4"
      >
        Tell me when prices drop for my stack
      </a>
    </section>
  );
}

export function MeterlineBlock(props: {
  why: ReturnType<typeof meterlineCase>;
  // leadFormFor's offerCall: the button shows exactly when the form offers
  // the call.
  offersCall: boolean;
  saving: number;
  idPrefix: string;
}) {
  const pct = formatPct(METERLINE_DISCOUNT);
  // In a sentence, a figure stays in the text face (mono commas read as gaps).
  const saving = (
    <span className="whitespace-nowrap tabular-nums">
      {formatUsd(props.saving)}
    </span>
  );
  if (!props.offersCall)
    return (
      <p className="text-sm text-muted">
        Committed capacity would take about {saving}/month more off (assumes a
        flat {pct} discount).
      </p>
    );
  const savingsLed = props.why === "savings";
  return (
    <section
      aria-labelledby={`${props.idPrefix}-meterline`}
      data-rise=""
      className="arrive [--from:80px] rounded-surface flex flex-wrap items-center justify-between gap-x-12 gap-y-4 p-6 ring-1 ring-inset ring-ink max-[480px]:p-4"
    >
      <div>
        {" "}
        <h2
          id={`${props.idPrefix}-meterline`}
          className="text-2xl font-semibold tracking-name"
        >
          {savingsLed
            ? "Capture this with Meterline"
            : "The lever left is committed capacity"}
        </h2>
        <p className="mt-2 max-w-[75ch]">
          {savingsLed ? (
            <>
              Meterline's routing gateway sends each request to the cheapest
              model that can handle it, which is how changes like these are made
              without rebuilding your stack. Committed capacity would take about{" "}
              {saving}
              /month more off on top.
            </>
          ) : (
            <>
              There is little left to fix yourself. At this volume, committed
              capacity would take about {saving}/month off this bill.
            </>
          )}
        </p>
        <p className="mt-1 text-[15px] text-muted">
          Assumes Meterline's discount is a flat {pct} off list price.
        </p>
      </div>{" "}
      <a
        href={`#${props.idPrefix}-save`}
        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-action px-6 text-center font-name tracking-name text-on-action transition-[color,background-color] duration-150 hover:bg-action-hover motion-reduce:transition-none"
      >
        Book a call with Meterline
      </a>
    </section>
  );
}
