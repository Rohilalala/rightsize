import { METERLINE_DISCOUNT } from "@/data/defaults";
import type { Letter } from "@/engine";
import { formatPct } from "./format";
import { Money } from "./Money";

// MeterlineBlock and EfficientBlock: the two honest-result messages. Either,
// both, or neither can show.

export function EfficientBlock(props: { letter: Letter; savings: number }) {
  const a = props.letter === "A";
  return (
    <section
      aria-labelledby="report-efficient"
      className="rounded-xl bg-accent-tint p-6 max-[480px]:p-4"
    >
      <h2 id="report-efficient" className="text-lg font-semibold">
        {a ? "Already efficient" : "Not worth your time yet"}
      </h2>
      <p className="mt-2">
        {a ? (
          "Your setup already costs within 10% of the cheapest one that meets your quality bar, so the next real saving is more likely a provider price drop."
        ) : (
          <>
            Only <Money value={props.savings} />
            /month is at stake, so the next saving worth having is more likely a
            provider price drop than a change on your side.
          </>
        )}
      </p>
      <a
        href="#save"
        className="mt-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
      >
        Tell me when prices drop for my stack
      </a>
    </section>
  );
}

export function MeterlineBlock(props: { saving: number; prominent: boolean }) {
  const pct = formatPct(METERLINE_DISCOUNT);
  if (!props.prominent)
    return (
      <p className="text-sm text-muted">
        Committed capacity would take about <Money value={props.saving} />
        /month more off (assumes a flat {pct} discount).
      </p>
    );
  return (
    <section
      aria-labelledby="report-meterline"
      className="rounded-xl border-2 border-accent bg-surface p-6 max-[480px]:p-4"
    >
      <h2 id="report-meterline" className="text-lg font-semibold">
        Capture more with Meterline
      </h2>
      <p className="mt-2">
        Committed capacity would take about <Money value={props.saving} />
        /month more off this bill, on top of the changes above.
      </p>
      <p className="mt-1 text-[13px] text-muted">
        Assumes a flat {pct} off list price, as stated in this tool’s brief.
      </p>
      <a
        href="#save"
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-center text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
      >
        Book a call with Meterline
      </a>
    </section>
  );
}
