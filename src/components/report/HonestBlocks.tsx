import { METERLINE_DISCOUNT } from "@/data/defaults";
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

export function EfficientBlock(props: {
  standing: Exclude<Standing, "savings">;
  idPrefix: string;
}) {
  const { title, body } = EFFICIENT[props.standing];
  return (
    <section
      aria-labelledby={`${props.idPrefix}-efficient`}
      data-rise=""
      className="rounded-surface bg-accent-tint p-6 max-[480px]:p-4"
    >
      <h2
        id={`${props.idPrefix}-efficient`}
        className="text-lg font-semibold tracking-name"
      >
        {title}
      </h2>
      <p className="mt-2">
        {body} Prices change often. Below you can leave a request to be told
        when they drop for the models you use; those emails are not automated
        yet.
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
      className="rounded-surface bg-surface p-6 shadow-surface ring-1 ring-accent max-[480px]:p-4"
    >
      <h2
        id={`${props.idPrefix}-meterline`}
        className="text-lg font-semibold tracking-name"
      >
        {savingsLed
          ? "Capture this with Meterline"
          : "The lever left is committed capacity"}
      </h2>
      <p className="mt-2">
        {savingsLed ? (
          <>
            Meterline's routing gateway sends each request to the cheapest model
            that can handle it, which is how changes like these are made without
            rebuilding your stack. Committed capacity would take about {saving}
            /month more off on top.
          </>
        ) : (
          <>
            There is little left to fix yourself. At this volume, committed
            capacity would take about {saving}/month off this bill.
          </>
        )}
      </p>
      <p className="mt-1 text-[13px] text-muted">
        Assumes a flat {pct} off list price, as stated in this tool's brief.
      </p>
      <a
        href={`#${props.idPrefix}-save`}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 text-center text-sm font-name tracking-name text-on-accent transition-[color,background-color] duration-150 hover:bg-accent-hover motion-reduce:transition-none"
      >
        Book a call with Meterline
      </a>
    </section>
  );
}
