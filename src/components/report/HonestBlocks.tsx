import { METERLINE_DISCOUNT } from "@/data/defaults";
import { formatPct } from "./format";
import { Money } from "./Money";
import type { meterlineCase, Standing } from "./view";

// MeterlineBlock and EfficientBlock: the two honest-result messages. Either,
// both, or neither can show.

export function EfficientBlock(props: {
  standing: Exclude<Standing, "savings">;
  savings: number;
}) {
  const a = props.standing === "efficient";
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

export function MeterlineBlock(props: {
  why: ReturnType<typeof meterlineCase>;
  saving: number;
}) {
  const pct = formatPct(METERLINE_DISCOUNT);
  const saving = <Money value={props.saving} />;
  if (props.why === "quiet")
    return (
      <p className="text-sm text-muted">
        Committed capacity would take about {saving}/month more off (assumes a
        flat {pct} discount).
      </p>
    );
  const savingsLed = props.why === "savings";
  return (
    <section
      aria-labelledby="report-meterline"
      className="rounded-xl border-2 border-accent bg-surface p-6 max-[480px]:p-4"
    >
      <h2 id="report-meterline" className="text-lg font-semibold">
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
        href="#save"
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-center text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
      >
        Book a call with Meterline
      </a>
    </section>
  );
}
