import { Fragment } from "react";
import type { EngineResult, MathStep } from "@/engine";
import { formatInput } from "./format";
import { formulas, STEP_NAMES, sourceLink } from "./view";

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

// A line's math: the models' pricing notes, then each step's inputs,
// sources, and price date. The formulas are shown once, in HowPriced.
export function MathDetails(props: {
  steps: MathStep[];
  priceNotes: string[];
  title: string;
}) {
  return (
    <details className="mt-6 border-t border-hairline pt-2">
      <summary className="cursor-pointer py-2 text-sm font-medium">
        See the math<span className="sr-only"> for {props.title}</span>
      </summary>
      <p className="mt-1 text-[13px] text-muted">
        The formula for each step is under{" "}
        <a href="#report-formulas" className="underline underline-offset-2">
          How each step is priced
        </a>
        .
      </p>
      <div className="mt-5 flex flex-col gap-8">
        {props.priceNotes.length > 0 && (
          <div>
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted">
              Pricing notes for these models
            </h4>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[13px] text-muted">
              {props.priceNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        )}
        {props.steps.map((s) => (
          <div key={s.step}>
            <h4 className="text-sm font-semibold">{STEP_NAMES[s.step]}</h4>
            {/* Row styles live on the table: a ten-line report has over a
                thousand of these rows, each repeated in the page payload. */}
            <table className="mt-2 w-full text-xs [&_td]:py-1.5 [&_th]:py-1.5 [&_tr]:border-b [&_tr]:border-hairline">
              <caption className="sr-only">
                Inputs for {STEP_NAMES[s.step]}
              </caption>
              <thead>
                <tr className="text-muted">
                  <th scope="col" className="pr-4 text-left font-medium">
                    Input
                  </th>
                  <th scope="col" className="text-right font-medium">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums [&_td]:whitespace-nowrap [&_td]:text-right [&_th]:pr-4 [&_th]:text-left [&_th]:font-normal [&_th]:text-muted [&_th]:[overflow-wrap:anywhere]">
                {Object.entries(s.inputs).map(([key, value]) => (
                  <tr key={key}>
                    <th scope="row">{key}</th>
                    <td>{formatInput(key, value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[13px]">
              <span className="text-muted">Sources: </span>
              {s.sourceUrls.map((u, i) => (
                <Fragment key={u}>
                  {i > 0 && " · "}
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

// Every step's formula, once per report.
export function HowPriced({ result }: { result: EngineResult }) {
  const { shared, steps } = formulas(result);
  return (
    <section
      aria-labelledby="report-formulas"
      className="rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4"
    >
      <h2 id="report-formulas" className="text-lg font-semibold">
        How each step is priced
      </h2>
      {shared && <p className="mt-2 text-sm text-muted">{shared}</p>}
      <dl className="mt-4 flex flex-col gap-3 text-sm">
        {steps.map((s) => (
          <div key={s.step}>
            <dt className="font-medium">{STEP_NAMES[s.step]}</dt>
            <dd className="text-muted">{s.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
