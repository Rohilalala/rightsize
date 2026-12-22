"use client";

import { useState } from "react";
import type { PROMPT_WORDS } from "@/app/prompt";
import { byFamily } from "@/schema/family";
import type { SpotModel } from "./spot";

// "$2", "$0.10", "$0.075".
function usd(n: number) {
  const decimals = String(n).split(".")[1]?.length ?? 0;
  return `$${decimals === 0 ? n : n.toFixed(Math.max(2, decimals))}`;
}

// Every model we have a price for, the way people know them: the maker, then
// the family, then the version, each with its price. `only` narrows it to
// the names a question is about.
export function ModelPicker(props: {
  words: typeof PROMPT_WORDS;
  models: SpotModel[];
  only?: string[];
  picked?: string;
  labelledBy: string;
  onPick: (name: string) => void;
}) {
  const { words: w, only, picked } = props;
  const models = only
    ? props.models.filter((m) => only.includes(m.name))
    : props.models;
  const providers = [...new Set(models.map((m) => m.providerLabel))];
  const [chosen, setChosen] = useState(
    models.find((m) => m.name === picked)?.providerLabel,
  );
  const provider =
    chosen && providers.includes(chosen) ? chosen : (providers[0] ?? "");
  return (
    <div>
      {providers.length > 1 && (
        <fieldset className="mb-3 flex flex-wrap gap-2">
          <legend className="sr-only">{w.parts.provider.name}</legend>
          {providers.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === provider}
              onClick={() => setChosen(p)}
              className={`min-h-11 cursor-pointer rounded-full px-4 text-sm font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none ${p === provider ? "bg-action text-on-action" : "text-muted ring-1 ring-inset ring-control hover:text-ink"}`}
            >
              {p}
            </button>
          ))}
        </fieldset>
      )}
      <ul
        aria-labelledby={props.labelledBy}
        // Half a row shows at the end, so it is plain that there are more.
        // On a very short window it gives way to the question and the reply.
        className="relative -mx-1 max-h-80 divide-y divide-hairline overflow-y-auto px-1 [@media(max-height:520px)]:max-h-24"
      >
        {byFamily(models.filter((m) => m.providerLabel === provider)).map(
          ([family, versions]) => (
            <li
              key={family}
              className="grid gap-x-4 gap-y-2 py-3 sm:grid-cols-[8.5rem_1fr]"
            >
              <p className="text-sm text-muted sm:pt-2.5">{family}</p>
              <ul className="flex flex-wrap gap-2">
                {versions.map((m) => (
                  <li key={m.name}>
                    <button
                      type="button"
                      aria-pressed={m.name === picked}
                      onClick={() => props.onPick(m.name)}
                      className={`flex min-h-11 cursor-pointer items-baseline gap-2 rounded-row px-3.5 py-2.5 text-left transition-[color,background-color] duration-150 hover:bg-action hover:text-on-action motion-reduce:transition-none ${m.name === picked ? "bg-action text-on-action" : "ring-1 ring-inset ring-control"}`}
                    >
                      <span className="text-sm font-name tracking-name">
                        {m.name}
                      </span>
                      {m.price && (
                        <span className="text-[14px] tabular-nums opacity-75">
                          {usd(m.price[0])} / {usd(m.price[1])}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ),
        )}
      </ul>
      <p className="mt-2 text-[15px] text-muted">{w.prices}</p>
    </div>
  );
}
