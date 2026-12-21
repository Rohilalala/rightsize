"use client";

import ActivityRibbon, {
  type ActivityPoint,
} from "@/components/reactbits/ActivityRibbon";
import { formatUsd } from "./format";

// The report's cost chart: React Bits' ActivityRibbon, scrubbed by pointer or
// arrow keys, in the report's money format. The one client file in report/:
// Waterfall (a server component) hands it plain points, and it imports only
// the vendor component and format.ts (a leaf), never engine/, data/ or the
// schema (app/r/[id]/client-imports.test.ts). The ribbon's one element ID
// comes from useId, which is unique per mounted report.
// The delta chip is off: the ribbon paints a fall red, and here every fall
// is a saving.
export function CostRibbon({ points }: { points: ActivityPoint[] }) {
  return (
    <ActivityRibbon
      data={points}
      // "per month" is in the label, not the unit: the unit sits after the
      // widest value's width, far from a shorter figure.
      label="Cost per month"
      unit=""
      formatValue={formatUsd}
      color="var(--color-accent)"
      showDelta={false}
      // Fills the card; its own inline width (388 px) is a default.
      className="w-full!"
    />
  );
}
