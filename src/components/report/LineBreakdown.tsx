import { Fragment } from "react";
import type { LineResult } from "@/engine";
import type { QualityReq, TaskType, WorkloadLine } from "@/schema/workload";
import { formatPct, formatUsd } from "./format";
import { MathDetails } from "./MathDetails";
import { Money } from "./Money";
import { OptionsTable } from "./OptionsTable";
import { LEVER_NAMES, LEVERS } from "./view";

// The form's wording for these (components/form/Field.tsx), which it does not
// export.
const TASK_WORDS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification or extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG or Q&A",
  agentic: "Agentic or multi-step",
};
const QUALITY_WORDS: Record<QualityReq, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

const label = "text-xs font-medium uppercase tracking-wider text-muted";
const count = (n: number) => n.toLocaleString("en-US");

// One workload line: what changes, why, the options, and the math.
export function LineBreakdown(props: {
  line: LineResult;
  input: WorkloadLine;
  index: number;
  names: Record<string, string>;
}) {
  const { line, input } = props;
  const name = (id: string) => props.names[id] ?? id;
  const title = input.label || `Line ${props.index + 1}`;
  const id = `report-line-${props.index}`;
  const saving = line.currentCost - line.optimisedCost;
  // Two models can carry the same note (a switch within one provider).
  const notes = [...new Set(line.notes)];
  return (
    <section
      aria-labelledby={id}
      className="rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4"
    >
      <h3 id={id} className="text-lg font-semibold">
        {title}
      </h3>
      <p className="mt-1 text-sm text-muted">
        {TASK_WORDS[input.task]} · {QUALITY_WORDS[input.quality]}
      </p>
      <p className="mt-0.5 font-mono text-[13px] tabular-nums text-muted">
        {[
          `${count(input.requestsPerMonth)} requests a month`,
          `${count(input.inputTokens)} tokens in`,
          `${count(input.outputTokens)} out`,
        ].map((part, i) => (
          <Fragment key={part}>
            {i > 0 && " · "}
            <span className="whitespace-nowrap">{part}</span>
          </Fragment>
        ))}
      </p>

      <dl className="mt-5 grid gap-4 border-y border-hairline py-4 sm:grid-cols-[1fr_1fr_auto] sm:gap-6">
        <div>
          <dt className={label}>Today</dt>
          <dd className="mt-1">
            <span className="font-medium">{name(line.currentModelId)}</span>
            <span className="block text-sm text-muted">
              <Money value={line.currentCost} />
              /month
            </span>
          </dd>
        </div>
        <div>
          <dt className={label}>Recommended</dt>
          <dd className="mt-1">
            <span className="font-medium">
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
            className={`mt-1 text-2xl ${formatUsd(saving) === "$0" ? "" : "text-accent"}`}
          >
            <Money value={saving} />
          </dd>
        </div>
      </dl>

      {line.routedModelId !== null && (
        <p className="mt-4 font-medium">
          Route{" "}
          <span className="font-mono tabular-nums">
            {formatPct(line.routedShare)}
          </span>{" "}
          of easy requests to {name(line.routedModelId)}.
        </p>
      )}
      <p className="mt-4">{line.reason}</p>

      {notes.length > 0 && (
        <div className="mt-5">
          <h4 className={label}>Cautions</h4>
          <ul className="mt-2 flex flex-col gap-2">
            {notes.map((note) => (
              <li
                key={note}
                className="rounded-lg bg-warning-tint px-3 py-2 text-sm"
              >
                {note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] sm:gap-8">
        <table className="w-full self-start text-sm">
          <caption className={`mb-2 text-left ${label}`}>
            Saving by lever
          </caption>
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
                className="border-b border-hairline last:border-0"
              >
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {LEVER_NAMES[lever]}
                </th>
                <td className="py-2 text-right">
                  <Money value={line.savings[lever]} saving />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <OptionsTable
          options={line.options}
          recommendedId={line.recommendedModelId}
          names={props.names}
        />
      </div>

      <MathDetails steps={line.math} title={title} />
    </section>
  );
}
