import { Fragment } from "react";
import type { EngineResult, MathStep } from "@/engine";
import { formatInput } from "./format";
import { inputLabel, splitInputs } from "./inputs";
import { Swatch } from "./Swatch";
import { formulas, LEVERS, STEP_NAMES, sourceLink } from "./view";

// A source as a link to an https address, its host as the text; the rest of
// the address is there for screen readers, so links to one host stay
// distinct. Anything else is shown as plain text.
function Source({ href }: { href: string }) {
  const link = sourceLink(href);
  if (link === null) return <span className="break-all">{href}</span>;
  return (
    <a href={href} className="underline underline-offset-2">
      {link.host}
      <span className="sr-only">{link.rest}</span>
    </a>
  );
}

// Inputs as a two-column table. Row styles live on the table: a long report
// has hundreds of these rows, each repeated in the page payload.
function Inputs(props: {
  caption: string;
  entries: [string, number | string][];
  names: Record<string, string>;
}) {
  return (
    <table className="mt-2 w-full text-[13px] [&_td]:py-1.5 [&_th]:py-1.5 [&_tr]:border-b [&_tr]:border-hairline">
      <caption className="sr-only">{props.caption}</caption>
      <thead>
        <tr className="text-xs text-muted">
          <th scope="col" className="pr-4 text-left font-medium">
            Input
          </th>
          <th scope="col" className="text-right font-medium">
            Value
          </th>
        </tr>
      </thead>
      <tbody className="[&_td]:whitespace-nowrap [&_td]:text-right [&_td]:font-mono [&_td]:text-xs [&_td]:tabular-nums [&_th]:pr-4 [&_th]:text-left [&_th]:font-normal [&_th]:text-muted">
        {props.entries.map(([key, value]) => (
          <tr key={key}>
            <th scope="row">{inputLabel(key, props.names)}</th>
            <td>{formatInput(key, value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const subhead = "text-[13px] font-medium text-muted";

// A lever step's colour swatch; today's cost and Meterline have none.
function StepSwatch({ step }: { step: MathStep["step"] }) {
  const lever = LEVERS.find((l) => l === step);
  return lever ? <Swatch lever={lever} /> : null;
}
const formulasId = (idPrefix: string) => `${idPrefix}-formulas`;

// A line's math: the models' pricing notes, the inputs that stay the same,
// then each step's own inputs, sources, and price date. The formulas are
// shown once, in HowPriced.
export function MathDetails(props: {
  steps: MathStep[];
  priceNotes: string[];
  names: Record<string, string>;
  title: string;
  idPrefix: string;
}) {
  const { constants, perStep } = splitInputs(props.steps);
  return (
    <details className="mt-6 border-t border-hairline pt-2">
      <summary className="cursor-pointer py-3 text-sm font-name tracking-name">
        See the math<span className="sr-only"> for {props.title}</span>
      </summary>
      <p className="mt-1 text-[13px] text-muted">
        The formula for each step is under{" "}
        <a
          href={`#${formulasId(props.idPrefix)}`}
          className="underline underline-offset-2"
        >
          How each step is priced
        </a>
        .
      </p>
      <div className="mt-5 flex flex-col gap-8">
        {props.priceNotes.length > 0 && (
          <div>
            <h4 className={subhead}>Pricing notes for these models</h4>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[13px] text-muted">
              {props.priceNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        )}
        {constants.length > 0 && (
          <div>
            <h4 className={subhead}>Inputs that stay the same</h4>
            <Inputs
              caption="Inputs that stay the same in every step"
              entries={constants}
              names={props.names}
            />
          </div>
        )}
        {props.steps.map((s, i) => (
          <div key={s.step}>
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <StepSwatch step={s.step} />
              {STEP_NAMES[s.step]}
            </h4>
            {perStep[i].length > 0 && (
              <Inputs
                caption={`Inputs for ${STEP_NAMES[s.step]}`}
                entries={perStep[i]}
                names={props.names}
              />
            )}
            <p className="mt-3 text-[13px]">
              <span className="text-muted">Sources: </span>
              {s.sourceUrls.map((u, k) => (
                <Fragment key={u}>
                  {k > 0 && " · "}
                  <Source href={u} />
                </Fragment>
              ))}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Prices checked{" "}
              <span className="font-mono tabular-nums">{s.checkedOn}</span>
            </p>
          </div>
        ))}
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
      className="arrive [--from:120px] rounded-surface bg-surface p-6 shadow-surface max-[480px]:p-4"
    >
      <h2
        id={formulasId(props.idPrefix)}
        className="text-2xl font-semibold tracking-name"
      >
        How each step is priced
      </h2>
      {shared.length > 0 && (
        <>
          <h3 className={`mt-5 ${subhead}`}>Cost of a line</h3>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted">
            {shared.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
        </>
      )}
      <h3 className={`mt-6 ${subhead}`}>What each step does</h3>
      <dl className="mt-3 grid gap-x-10 gap-y-5 text-sm md:grid-cols-2 xl:grid-cols-3">
        {steps.map((s) => (
          <div
            key={s.step}
            className="arrive [--from:30px] xl:[&:nth-child(3n)]:[--from:150px] xl:[&:nth-child(3n+2)]:[--from:90px]"
          >
            <dt className="flex items-center gap-2 font-name tracking-name">
              <StepSwatch step={s.step} />
              {STEP_NAMES[s.step]}
            </dt>
            <dd className="text-muted">{s.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
