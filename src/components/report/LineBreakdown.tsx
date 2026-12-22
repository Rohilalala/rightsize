import { Fragment } from "react";
import type { LineResult } from "@/engine";
import { QUALITY_TEXT, TASK_LABELS } from "@/schema/labels";
import type { WorkloadLine } from "@/schema/workload";
import { keepDates } from "./dates";
import { formatPct, isZeroUsd, plural } from "./format";
import { foldSummary, MathDetails } from "./MathDetails";
import { Money } from "./Money";
import { OptionsTable } from "./OptionsTable";
import { Swatch } from "./Swatch";
import { LEVER_NAMES, LEVERS, lineTitle, modelName } from "./view";

const label = "text-[15px] font-medium text-muted";

// One workload line: what changes, why, the options, and the math. `input`
// is the workload line it came from, if found.
export function LineBreakdown(props: {
  line: LineResult;
  input: WorkloadLine | undefined;
  index: number;
  names: Record<string, string>;
  idPrefix: string;
}) {
  const { line, input } = props;
  const name = (id: string) => modelName(props.names, id);
  const title = lineTitle(input, props.index);
  const id = `${props.idPrefix}-line-${props.index}`;
  const saving = line.currentCost - line.optimisedCost;
  const notes = [...new Set(line.notes)];
  return (
    <section
      aria-labelledby={id}
      data-rise=""
      className="arrive isolate rounded-surface bg-surface p-6 shadow-surface [--from:160px] max-[480px]:p-4"
    >
      <div className="grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-2">
        <div>
          <h3
            id={id}
            className="text-2xl font-semibold tracking-name [overflow-wrap:anywhere]"
          >
            {title}
          </h3>
          {input && (
            <>
              <p className="mt-1 text-sm text-muted">
                {TASK_LABELS[input.task]} · {QUALITY_TEXT[input.quality][0]}
              </p>
              <p className="mt-0.5 text-[15px] tabular-nums text-muted">
                {[
                  `${plural(input.requestsPerMonth, "request")} a month`,
                  `${plural(input.inputTokens, "token")} in`,
                  `${input.outputTokens.toLocaleString("en-US")} out`,
                ].map((part, i) => (
                  <Fragment key={part}>
                    {i > 0 && " · "}
                    <span className="whitespace-nowrap">{part}</span>
                  </Fragment>
                ))}
              </p>
            </>
          )}

          <dl className="-mx-[18px] mt-5 grid gap-4 rounded-well px-[18px] py-4 max-[480px]:-mx-2.5 max-[480px]:px-2.5 sm:grid-cols-[1fr_1fr_auto] sm:gap-6">
            <div>
              <dt className={label}>Today</dt>
              <dd className="mt-1">
                <span className="font-name tracking-name">
                  {name(line.currentModelId)}
                </span>
                <span className="block text-sm text-muted">
                  <Money value={line.currentCost} />
                  /month
                </span>
              </dd>
            </div>
            <div>
              <dt className={label}>Recommended</dt>
              <dd className="mt-1">
                <span className="font-name tracking-name">
                  {line.recommendedModelId === line.currentModelId
                    ? `Keep ${name(line.currentModelId)}`
                    : name(line.recommendedModelId)}
                </span>
                <span className="block text-sm text-muted">
                  <Money value={line.optimisedCost} />
                  /month after every change
                </span>
              </dd>
            </div>
            <div className="sm:text-right">
              <dt className={label}>Monthly saving</dt>
              <dd
                className={`mt-1 text-2xl ${isZeroUsd(saving) ? "" : "text-accent"}`}
              >
                <Money value={saving} />
              </dd>
            </div>
          </dl>

          {line.routedModelId !== null && (
            <p className="mt-4 font-medium">
              Route the easy{" "}
              <span className="font-mono tabular-nums">
                {formatPct(line.routedShare)}
              </span>{" "}
              of requests to {name(line.routedModelId)}.
            </p>
          )}
          <p className="mt-4 max-w-[75ch]">{keepDates(line.reason)}</p>

          {notes.length > 0 && (
            <div className="mt-5">
              <h4 className={label}>Cautions</h4>
              <ul className="mt-2 flex flex-col gap-2">
                {notes.map((note) => (
                  <li
                    key={note}
                    className="rounded-row bg-warning-tint px-3 py-2 text-sm"
                  >
                    {keepDates(note)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <OptionsTable
          options={line.options}
          recommendedId={line.recommendedModelId}
          names={props.names}
          idPrefix={id}
        />
      </div>

      <details className="mt-6 border-t border-hairline">
        <summary className={foldSummary}>
          Savings by lever
          <span className="sr-only"> for {title}</span>
        </summary>
        <div className="pt-2 pb-6">
          <table className="w-full max-w-xl text-sm">
            <caption className="sr-only">Saving by lever</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Lever</th>
                <th scope="col">Saving a month</th>
              </tr>
            </thead>
            <tbody>
              {LEVERS.map((lever) => (
                <tr
                  key={lever}
                  data-lever={lever}
                  className="border-b border-hairline last:border-0"
                >
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="inline-flex items-center gap-2">
                      <Swatch lever={lever} />
                      {LEVER_NAMES[lever]}
                    </span>
                  </th>
                  <td className="py-2 text-right">
                    <Money value={line.savings[lever]} saving />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <MathDetails
        steps={line.math}
        priceNotes={[...new Set(line.priceNotes)]}
        names={props.names}
        title={title}
        idPrefix={props.idPrefix}
      />
    </section>
  );
}
