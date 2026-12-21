import type { Lever } from "@/engine";
import { LEVER_BG, Swatch } from "./Swatch";
import { capturedPct, gaugeShare, LEVER_NAMES, LEVERS } from "./view";

// How much of each lever is already captured, as ContextMeter's rows: a
// swatch, the name, a thin track and the figure, in a well. The words carry
// the value, the track only shows it.
export function Gauges({ gauges }: { gauges: Record<Lever, number> }) {
  return (
    <div>
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
        Already captured, by lever
      </h3>
      <ul className="mt-3 grid gap-0.5 rounded-well bg-well p-[5px]">
        {LEVERS.map((lever) => {
          const pct = capturedPct(gauges[lever]);
          return (
            <li
              key={lever}
              className="flex min-h-9 items-center gap-[9px] rounded-row px-2.5 py-1.5 text-[13px] tracking-[-0.01em]"
            >
              <Swatch lever={lever} />
              <p className="flex-1 whitespace-nowrap">{LEVER_NAMES[lever]}</p>
              <div
                aria-hidden="true"
                className="h-[5px] w-[24%] min-w-8 overflow-hidden rounded-[5px] bg-hairline"
              >
                <div
                  className={`h-full rounded-[inherit] ${LEVER_BG[lever]}`}
                  style={{ width: `${gaugeShare(gauges[lever]) * 100}%` }}
                />
              </div>
              <p className="min-w-[52px] whitespace-nowrap text-right text-xs font-medium tracking-[-0.02em] text-muted">
                {pct === null ? (
                  "Nothing left to gain"
                ) : (
                  <>
                    <span className="font-mono tabular-nums">{pct}</span>{" "}
                    captured
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
