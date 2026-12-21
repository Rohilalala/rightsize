import { Fragment } from "react";
import type { MathStep } from "@/engine";
import { formatInput } from "./format";

const STEP_WORDS: Record<MathStep["step"], string> = {
  baseline: "Today's cost",
  downgrade: "Model switch",
  routing: "Routing",
  caching: "Caching",
  batch: "Batch",
  meterline: "Meterline committed capacity",
};

// A source link reads as its host; the rest of the address is there for
// screen readers, so links to one host stay distinguishable.
function Source({ href }: { href: string }) {
  const url = new URL(href);
  return (
    <a href={href} className="underline underline-offset-2">
      {url.hostname}
      <span className="sr-only">
        {url.pathname}
        {url.hash}
      </span>
    </a>
  );
}

// Every step of a line's math: the models' pricing notes, then each step's
// formula, inputs, sources, and price date.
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
      <div className="mt-2 flex flex-col gap-8">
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
            <h4 className="text-sm font-semibold">{STEP_WORDS[s.step]}</h4>
            <p className="mt-1 text-[13px] text-muted">{s.formula}</p>
            <table className="mt-3 w-full text-xs">
              <caption className="sr-only">
                Inputs for {STEP_WORDS[s.step]}
              </caption>
              <thead>
                <tr className="border-b border-hairline text-muted">
                  <th scope="col" className="py-1.5 pr-4 text-left font-medium">
                    Input
                  </th>
                  <th scope="col" className="py-1.5 text-right font-medium">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {Object.entries(s.inputs).map(([key, value]) => (
                  <tr key={key} className="border-b border-hairline">
                    <th
                      scope="row"
                      className="py-1.5 pr-4 text-left font-normal text-muted [overflow-wrap:anywhere]"
                    >
                      {key}
                    </th>
                    <td className="whitespace-nowrap py-1.5 text-right">
                      {formatInput(key, value)}
                    </td>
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
