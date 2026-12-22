import type { ReactNode } from "react";
import type { EngineResult, MathStep } from "@/engine";
import { keepDates } from "./dates";
import { formatInput } from "./format";
import { constantTables, inputLabel, splitInputs, stepRows } from "./inputs";
import { Swatch } from "./Swatch";
import { formulas, LEVERS, modelName, STEP_NAMES, sourceLink } from "./view";

// A source as a link to an https address, its host as the text; the rest of
// the address is there for screen readers, so links to one host stay
// distinct. Anything else is shown as plain text.
function Source({ href }: { href: string }) {
  const link = sourceLink(href);
  if (link === null) return <span className="break-all">{href}</span>;
  return (
    <a
      href={href}
      className="inline-flex min-h-11 items-center underline underline-offset-4"
    >
      {link.host}
      <span className="sr-only">{link.rest}</span>
    </a>
  );
}

// Inputs as a table: a row per input, a column per step or model. Too wide
// for a phone, it scrolls sideways inside itself with the row names held in
// place. Row styles live on the table: a long report has many of these rows,
// each repeated in the page payload.
function Matrix(props: {
  caption: string;
  corner: string;
  columns: ReactNode[];
  rows: { label: string; cells: (string | undefined)[]; strong?: boolean }[];
}) {
  return (
    <section
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must take the keyboard
      tabIndex={0}
      aria-label={props.caption}
      className="relative overflow-x-auto rounded-row"
    >
      <table className="w-full text-base tabular-nums [&_td]:whitespace-nowrap [&_td]:px-4 max-sm:[&_td]:px-2 max-sm:[&_th[scope=row]]:max-w-30 [&_td]:py-2.5 [&_td]:text-right [&_th[scope=row]]:sticky [&_th[scope=row]]:left-0 [&_th[scope=row]]:bg-surface [&_th[scope=row]]:py-2.5 [&_th[scope=row]]:pr-4 [&_th[scope=row]]:text-left [&_th[scope=row]]:font-normal [&_tr]:border-b [&_tr]:border-hairline">
        <caption className="sr-only">{props.caption}</caption>
        <thead>
          <tr className="align-bottom">
            <th
              scope="col"
              className="sticky left-0 min-w-44 bg-surface max-sm:min-w-30 py-3 pr-4 text-left font-normal text-muted"
            >
              {props.corner}
            </th>
            {props.columns.map((c, i) => (
              <th
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
                key={i}
                scope="col"
                className="px-4 py-3 text-right font-name tracking-name max-sm:px-2"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => (
            <tr
              key={r.label}
              className={r.strong ? "font-semibold" : undefined}
            >
              <th
                scope="row"
                className={r.strong ? "font-semibold!" : undefined}
              >
                {r.label}
              </th>
              {r.cells.map((v, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
                <td key={i}>
                  {v ?? (
                    <>
                      <span aria-hidden="true" className="text-muted">
                        –
                      </span>
                      <span className="sr-only">not used</span>
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// A row that opens: its whole width is the target, with a plus that turns.
export const foldSummary =
  "flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-name tracking-name after:text-3xl after:font-normal after:leading-none after:transition-transform after:content-['+'/''] motion-reduce:after:transition-none [details[open]>&]:after:rotate-45 [&::-webkit-details-marker]:hidden";

const subhead = "mb-2 text-xl font-semibold tracking-name";

// A lever step's colour swatch; today's cost and Meterline have none.
function StepSwatch({ step }: { step: MathStep["step"] }) {
  const lever = LEVERS.find((l) => l === step);
  return lever ? <Swatch lever={lever} /> : null;
}
const formulasId = (idPrefix: string) => `${idPrefix}-formulas`;

// A line's math in reading order: what each step did to the cost, the line's
// own inputs, what each model charges, then the sources, each listed once and
// numbered in the steps' table. The formulas are shown once per report, in
// HowPriced.
export function MathDetails(props: {
  steps: MathStep[];
  priceNotes: string[];
  names: Record<string, string>;
  title: string;
  idPrefix: string;
}) {
  const { steps, names } = props;
  const { constants, perStep } = splitInputs(steps);
  const { line, models, terms } = constantTables(constants);
  const sources = [...new Set(steps.flatMap((s) => s.sourceUrls))];
  const dates = [...new Set(steps.map((s) => s.checkedOn))];
  const show = (key: string, v: number | string | undefined) =>
    v === undefined ? undefined : formatInput(key, v);
  return (
    <details className="border-t border-hairline">
      <summary className={foldSummary}>
        See the math<span className="sr-only"> for {props.title}</span>
      </summary>
      <div className="flex flex-col gap-12 pt-2 pb-6">
        <div>
          <h4 className={subhead}>What each step does to the cost</h4>
          <p className="mb-3 max-w-[70ch] text-muted">
            Steps run left to right, each starting from the cost the last one
            left. The formulas are under{" "}
            <a
              href={`#${formulasId(props.idPrefix)}-body`}
              className="underline underline-offset-4"
            >
              How each step is priced
            </a>
            .
          </p>
          <Matrix
            caption={`Each step's inputs and cost for ${props.title}`}
            corner="Per month"
            columns={steps.map((s) => (
              <span
                key={s.step}
                className="inline-flex items-center gap-2 whitespace-nowrap"
              >
                <StepSwatch step={s.step} />
                {STEP_NAMES[s.step]}
              </span>
            ))}
            rows={[
              ...stepRows(perStep).map((r) => ({
                label: inputLabel(r.key, names),
                cells: r.cells.map((v) => show(r.key, v)),
                strong: r.key === "cost",
              })),
              {
                label: "Sources, numbered below",
                cells: steps.map((s) =>
                  s.sourceUrls.map((u) => sources.indexOf(u) + 1).join(", "),
                ),
              },
              ...(dates.length > 1
                ? [
                    {
                      label: "Prices checked",
                      cells: steps.map((s) => s.checkedOn),
                    },
                  ]
                : []),
            ]}
          />
        </div>

        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          {line.length > 0 && (
            <div>
              <h4 className={subhead}>Your inputs</h4>
              <Matrix
                caption={`Inputs entered for ${props.title}`}
                corner="Input"
                columns={["Value"]}
                rows={line.map(([key, v]) => ({
                  label: inputLabel(key, names),
                  cells: [show(key, v)],
                }))}
              />
            </div>
          )}
          {terms.length > 0 && (
            <div className="min-w-0">
              <h4 className={subhead}>What each model charges</h4>
              <Matrix
                caption={`Prices and terms of the models for ${props.title}`}
                corner="Term"
                columns={models.map((id) => modelName(names, id))}
                rows={terms.map((r) => ({
                  label: inputLabel(r.key, names),
                  cells: r.cells.map((v) => show(r.key, v)),
                }))}
              />
            </div>
          )}
        </div>

        {props.priceNotes.length > 0 && (
          <div>
            <h4 className={subhead}>Pricing notes for these models</h4>
            <ul className="flex max-w-[75ch] list-disc flex-col gap-2 pl-5">
              {props.priceNotes.map((note) => (
                <li key={note}>{keepDates(note)}</li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h4 className={subhead}>Sources</h4>
          <p className="text-muted">
            Prices checked{" "}
            <span className="tabular-nums">{dates.join(", ")}</span>
          </p>
          <ol className="mt-1 flex list-inside list-decimal flex-wrap gap-x-8 tabular-nums">
            {sources.map((u) => (
              <li key={u}>
                <Source href={u} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </details>
  );
}

// Every step's formula, once per report: the cost of a line as a list of its
// terms, then what each step changes.
export function HowPriced(props: { result: EngineResult; idPrefix: string }) {
  const { shared, steps } = formulas(props.result);
  return (
    <section
      aria-labelledby={formulasId(props.idPrefix)}
      data-rise=""
      className="arrive rounded-surface bg-surface px-6 shadow-surface [--from:120px] max-[480px]:px-4"
    >
      {/* Closed: reference material. A link to the body opens it (browsers
          open a <details> that holds the target of a link). */}
      <details>
        <summary className={foldSummary}>
          <h2
            id={formulasId(props.idPrefix)}
            className="text-2xl font-semibold tracking-name"
          >
            How each step is priced
          </h2>
        </summary>
        <div
          id={`${formulasId(props.idPrefix)}-body`}
          className="scroll-mt-40 pb-6"
        >
          {shared.length > 0 && (
            <>
              <h3 className={subhead}>Cost of a line</h3>
              <ul className="flex max-w-[80ch] list-disc flex-col gap-2 pl-5">
                {shared.map((term) => (
                  <li key={term}>{term}</li>
                ))}
              </ul>
            </>
          )}
          <h3 className={`mt-8 ${subhead}`}>What each step does</h3>
          <dl className="mt-3 grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
            {steps.map((s) => (
              <div key={s.step}>
                <dt className="flex items-center gap-2 font-name tracking-name">
                  <StepSwatch step={s.step} />
                  {STEP_NAMES[s.step]}
                </dt>
                <dd className="mt-1 text-muted">{s.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
    </section>
  );
}
