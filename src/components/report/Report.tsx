import type { EngineResult } from "@/engine";
import type { Workload } from "@/schema/workload";
import { Gauges } from "./Gauges";
import { GradeBadge } from "./GradeBadge";
import { Headline } from "./Headline";
import { EfficientBlock, MeterlineBlock } from "./HonestBlocks";
import { LineBreakdown } from "./LineBreakdown";
import { HowPriced } from "./MathDetails";
import { inputFor, meterlineCase, standing, verdict } from "./view";
import { Waterfall } from "./Waterfall";

const REPO = "https://github.com/Rohilalala/rightsize/blob/main";

// The whole report, server-rendered with no client JavaScript. The page
// supplies the <h1>; headings here start at <h2>.
export function Report(props: {
  result: EngineResult;
  workload: Workload;
  modelNames: Record<string, string>;
}) {
  const { result } = props;
  const { totals, grade } = result;
  const stands = standing(result);
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="report-grade"
        className="flex flex-col gap-6 rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4 sm:gap-8 sm:p-8"
      >
        <GradeBadge grade={grade} verdict={verdict(result)} />
        <div className="border-t border-hairline pt-6 sm:pt-8">
          <Headline totals={totals} />
        </div>
        <div className="border-t border-hairline pt-6 sm:pt-8">
          <Gauges gauges={grade.gauges} />
        </div>
      </section>

      {stands !== "savings" && <EfficientBlock standing={stands} />}
      <MeterlineBlock
        why={meterlineCase(result)}
        saving={totals.meterlineSaving}
      />

      <Waterfall totals={totals} />

      <section aria-labelledby="report-lines" className="flex flex-col gap-4">
        <h2 id="report-lines" className="mt-4 text-lg font-semibold">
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
          />
        ))}
      </section>

      <HowPriced result={result} />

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
