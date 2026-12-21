import type { Lever } from "@/engine";

// Each lever's colour, the same wherever it appears: the gauges, the line
// tables, the math. The meter's four data colours (app/globals.css).
export const LEVER_BG: Record<Lever, string> = {
  downgrade: "bg-blue",
  routing: "bg-violet",
  caching: "bg-teal",
  batch: "bg-amber",
};

// A lever's name in its colour (each passes 4.5:1 on a surface).
export const LEVER_TEXT: Record<Lever, string> = {
  downgrade: "text-blue",
  routing: "text-violet",
  caching: "text-teal",
  batch: "text-amber",
};

// The meter's 9 px swatch beside a lever's name; decorative, the name says it.
export function Swatch({ lever }: { lever: Lever }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-[9px] shrink-0 rounded-[3px] ${LEVER_BG[lever]}`}
    />
  );
}
