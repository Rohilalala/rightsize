import { Fragment } from "react";
import type { ModelOption } from "@/engine";
import { TIER_LABELS } from "@/schema/labels";
import { Money } from "./Money";
import { modelName } from "./view";

// Up to three models that meet the line's quality bar, cheapest first. The
// row header is the model name; the second row, tied to it by `headers`,
// carries the trade-off at full width so the table fits a phone.
export function OptionsTable(props: {
  options: ModelOption[];
  recommendedId: string;
  names: Record<string, string>;
  idPrefix: string;
}) {
  if (props.options.length === 0) return null;
  return (
    <table className="w-full self-start text-sm">
      <caption className="mb-2 text-left text-[15px] font-medium text-muted">
        Top model options, cheapest first
      </caption>
      <thead>
        <tr className="border-b border-hairline text-[15px] text-muted">
          <th scope="col" className="py-2 pr-3 text-left font-medium">
            Model
          </th>
          <th scope="col" className="py-2 pr-3 text-left font-medium">
            Tier
          </th>
          <th scope="col" className="py-2 text-right font-medium">
            Monthly cost, with all changes
          </th>
        </tr>
      </thead>
      <tbody>
        {props.options.map((o, k) => {
          const id = `${props.idPrefix}-option-${k}`;
          return (
            <Fragment key={o.modelId}>
              <tr className="align-top">
                <th
                  scope="row"
                  id={id}
                  className="pt-3 pr-3 text-left font-name tracking-name"
                >
                  {modelName(props.names, o.modelId)}
                </th>
                <td className="whitespace-nowrap pt-3 pr-3">
                  {TIER_LABELS[o.tier]}
                </td>
                <td className="pt-3 text-right">
                  <Money value={o.monthlyCost} />
                </td>
              </tr>
              <tr className="border-b border-hairline last:border-0">
                <td
                  colSpan={3}
                  headers={id}
                  className="pt-1 pb-3 text-[15px] text-muted"
                >
                  {o.modelId === props.recommendedId && (
                    <span className="mr-2 inline-flex h-5 items-center justify-center rounded-full px-2 ring-1 ring-inset ring-teal text-center align-[1px] text-xs font-medium text-accent">
                      Recommended
                    </span>
                  )}
                  {o.tradeOff}
                </td>
              </tr>
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
