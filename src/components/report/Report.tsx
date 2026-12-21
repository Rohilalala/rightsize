import type { EngineResult } from "@/engine";
import type { Workload } from "@/schema/workload";
import { GradeBadge } from "./GradeBadge";
import { Headline } from "./Headline";
import { EfficientBlock, MeterlineBlock } from "./HonestBlocks";
import { LineBreakdown } from "./LineBreakdown";
import { HowPriced } from "./MathDetails";
import { inputFor, leadFormFor, meterlineCase, verdict } from "./view";
import { Waterfall } from "./Waterfall";

const REPO = "https://github.com/Rohilalala/rightsize/blob/main";

// The whole report, server-rendered with no client JavaScript. The page
// supplies the <h1>; headings here start at <h2>. Every element ID starts
// with `idPrefix`, unique per report: Next can keep two report pages alive.
export function Report(props: {
  result: EngineResult;
  workload: Workload;
  modelNames: Record<string, string>;
  idPrefix: string;
}) {
  const { result, idPrefix } = props;
  const { totals, grade } = result;
  // The same decision the page gives the lead form, so the links match it.
  const lead = leadFormFor(result);
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby={`${idPrefix}-grade`}
        className="flex flex-col gap-6 rounded-surface bg-surface p-6 shadow-surface max-[480px]:p-4 sm:gap-8 sm:p-8"
      >
        <GradeBadge
          grade={grade}
          verdict={verdict(result)}
          idPrefix={idPrefix}
        />
        {/* A well 6 px inside the card's edge (the meter's panel), its
            content level with the card's. */}
        <div className="-mx-[18px] -mb-[18px] rounded-well bg-well p-[18px] max-[480px]:-mx-2.5 max-[480px]:-mb-2.5 max-[480px]:p-2.5 sm:-mx-[26px] sm:-mb-[26px] sm:p-[26px]">
          <Headline totals={totals} />
        </div>
      </section>

      {lead.variant === "price_alert" && (
        <EfficientBlock standing={lead.standing} idPrefix={idPrefix} />
      )}
      <MeterlineBlock
        why={meterlineCase(result)}
        offersCall={lead.offerCall}
        saving={totals.meterlineSaving}
        idPrefix={idPrefix}
      />

      <Waterfall totals={totals} gauges={grade.gauges} idPrefix={idPrefix} />

      <section
        aria-labelledby={`${idPrefix}-lines`}
        className="flex flex-col gap-4"
      >
        <h2
          id={`${idPrefix}-lines`}
          className="mt-4 text-lg font-semibold tracking-name"
        >
          Line by line
        </h2>
        {result.lines.map((line, i) => (
          <LineBreakdown
            // Line IDs can repeat in a hand-made workload; the position cannot.
            key={`${i}:${line.lineId}`}
            line={line}
            input={inputFor(props.workload, line.lineId, i)}
            index={i}
            names={props.modelNames}
            idPrefix={idPrefix}
          />
        ))}
      </section>

      <HowPriced result={result} idPrefix={idPrefix} />

      <p className="mt-2 text-[13px] text-muted">
        Prices as of{" "}
        <span className="font-mono tabular-nums">{result.snapshotId}</span> ·
        engine v{result.engineVersion} · every price and tier placement is
        sourced in{" "}
        <a
          href={`${REPO}/PRICING_SOURCES.md`}
          className="underline underline-offset-2"
        >
          PRICING_SOURCES.md
        </a>{" "}
        and{" "}
        <a
          href={`${REPO}/MODEL_TIERS.md`}
          className="underline underline-offset-2"
        >
          MODEL_TIERS.md
        </a>
      </p>
    </div>
  );
}
