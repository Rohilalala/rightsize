import type { Tier } from "@/data/types";
import type { ModelOption } from "@/engine";
import { Money } from "./Money";

const TIER_WORDS: Record<Tier, string> = {
  A: "Top tier",
  B: "Strong",
  C: "Adequate",
  none: "Not rated",
};

// Up to three models that meet the line's quality bar, cheapest first. The
// trade-off sits under the model name so the table fits a phone.
export function OptionsTable(props: {
  options: ModelOption[];
  recommendedId: string;
  names: Record<string, string>;
}) {
  if (props.options.length === 0) return null;
  return (
    <table className="w-full text-sm">
      <caption className="mb-2 text-left text-xs font-medium uppercase tracking-wider text-muted">
        Cheapest models that qualify
      </caption>
      <thead>
        <tr className="whitespace-nowrap border-b border-hairline text-[13px] text-muted">
          <th scope="col" className="py-2 pr-3 text-left font-medium">
            Model
          </th>
          <th scope="col" className="py-2 pr-3 text-left font-medium">
            Tier
          </th>
          <th scope="col" className="py-2 text-right font-medium">
            Monthly cost
          </th>
        </tr>
      </thead>
      <tbody>
        {props.options.map((o) => (
          <tr
            key={o.modelId}
            className="border-b border-hairline align-top last:border-0"
          >
            <th scope="row" className="py-3 pr-3 text-left font-normal">
              <span className="font-medium">
                {props.names[o.modelId] ?? o.modelId}
              </span>
              {o.modelId === props.recommendedId && (
                <span className="ml-2 inline-flex h-5 items-center justify-center rounded-full bg-accent-tint px-2 text-center align-[1px] text-xs font-medium text-accent-hover">
                  Recommended
                </span>
              )}
              <span className="mt-1 block text-[13px] text-muted">
                {o.tradeOff}
              </span>
            </th>
            <td className="whitespace-nowrap py-3 pr-3">
              {TIER_WORDS[o.tier]}
            </td>
            <td className="py-3 text-right">
              <Money value={o.monthlyCost} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
