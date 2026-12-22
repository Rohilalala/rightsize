import { DepthDial } from "@/components/motion/DepthDial";
import type { EngineResult } from "@/engine";
import type { Workload } from "@/schema/workload";
import { EfficientBlock, MeterlineBlock } from "./HonestBlocks";
import { LineBreakdown } from "./LineBreakdown";
import { HowPriced } from "./MathDetails";
import { Summary } from "./Summary";
import {
  changeComing,
  inputFor,
  leadFormFor,
  meterlineCase,
  savingsLeft,
} from "./view";
import { Waterfall } from "./Waterfall";

const REPO = "https://github.com/Rohilalala/rightsize/blob/main";

// The whole report, server-rendered into the page's HTML. Its client parts
// hydrate on top: the summary's MagicBento tiles (Summary.tsx) and the cost
// ribbon (CostRibbon.tsx), which take plain props. The page supplies the
// <h1>; headings here start at <h2>. Every element ID starts with
// `idPrefix`, unique per report: Next can keep two report pages alive.
export function Report(props: {
  result: EngineResult;
  workload: Workload;
  modelNames: Record<string, string>;
  idPrefix: string;
}) {
  const { result, idPrefix } = props;
  const { totals } = result;
  // The same decision the page gives the lead form, so the links match it.
  const lead = leadFormFor(result);
  return (
    <div className="report flex flex-col gap-6">
      <section aria-labelledby={`${idPrefix}-grade`}>
        <Summary
          result={result}
          workload={props.workload}
          idPrefix={idPrefix}
        />
      </section>

      {lead.variant === "price_alert" && (
        <EfficientBlock
          standing={lead.standing}
          coming={changeComing(result)}
          left={savingsLeft(result)}
          idPrefix={idPrefix}
        />
      )}
      <MeterlineBlock
        why={meterlineCase(result)}
        offersCall={lead.offerCall}
        saving={totals.meterlineSaving}
        idPrefix={idPrefix}
      />

      <Waterfall totals={totals} idPrefix={idPrefix} />

      <section
        aria-labelledby={`${idPrefix}-lines`}
        className="flex flex-col gap-4"
      >
        {/* A chapter break: room for the dial to turn behind the heading. */}
        <div className="relative isolate py-20 max-lg:py-10">
          <DepthDial
            bleed
            className="-top-40 -right-32 size-[680px] max-lg:size-[380px]"
          />
          <h2
            id={`${idPrefix}-lines`}
            className="depth text-[clamp(2.25rem,5vw,4.5rem)]/[1.02] [--depth:-60px] font-semibold tracking-[-0.04em]"
          >
            Line by line
          </h2>
        </div>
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

      <p className="mt-2 text-[15px] text-muted">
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
