import type { Lever } from "@/engine";
import { capturedPct, gaugeShare, LEVER_NAMES, LEVERS } from "./view";

// How much of each lever is already captured; the words carry the value, the
// bar only shows it.
export function Gauges({ gauges }: { gauges: Record<Lever, number> }) {
  return (
    <div>
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
        Already captured, by lever
      </h3>
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {LEVERS.map((lever) => {
          const pct = capturedPct(gauges[lever]);
          return (
            <li key={lever}>
              <p className="text-sm font-medium">{LEVER_NAMES[lever]}</p>
              <div
                aria-hidden="true"
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-accent-tint"
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${gaugeShare(gauges[lever]) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-[13px] text-muted">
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
