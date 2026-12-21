import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Totals } from "@/engine";
import { costPoints } from "./view";
import { Waterfall } from "./Waterfall";

// The cost chart's text alternatives, rendered to a string as on the page:
// the ribbon is a named slider with a value text, the five points come in
// lever order, the table gives one row per lever with its figures, and with
// no lever saving one sentence replaces the chart.

const totals = (savings: Totals["savings"], current = 5_600): Totals => {
  const saved = Object.values(savings).reduce((a, b) => a + b, 0);
  return {
    current,
    optimised: current - saved,
    monthlySavings: saved,
    annualSavings: saved * 12,
    meterlineSaving: 0,
    savings,
  };
};
const html = (t: Totals) =>
  renderToStaticMarkup(
    createElement(Waterfall, { totals: t, idPrefix: "report-AAAAAAAAAAAA" }),
    { identifierPrefix: "report-AAAAAAAAAAAA-" },
  );

describe("the cost chart", () => {
  const saving = totals({
    downgrade: 4_900,
    routing: 157.5,
    caching: 0,
    batch: 0,
  });

  it("has five points in lever order, each the running monthly cost", () => {
    expect(costPoints(saving)).toEqual([
      { label: "Today", value: 5_600 },
      { label: "After model switch", value: 700 },
      { label: "After routing", value: 542.5 },
      { label: "After caching", value: 542.5 },
      { label: "After batch", value: 542.5 },
    ]);
  });

  it("is a slider named for what it shows, whose value text reads the point it opens on", () => {
    const page = html(saving);
    expect(page).toMatch(/role="slider"[^>]*aria-label="Cost per month"/);
    expect(page).toMatch(/aria-valuetext="After batch, \$543 ?"/);
    expect(page).toMatch(/aria-valuemin="0"[^>]*aria-valuemax="4"/);
  });

  it("keeps the table: one row per step, every lever with its saving and running total", () => {
    const page = html(saving);
    expect(page).toContain("Chart data as a table");
    const rows = [
      ...page.matchAll(/<tr[^>]*><th scope="row"[^>]*>(.*?)<\/th>(.*?)<\/tr>/g),
    ].map((m) => [
      m[1].replace(/<[^>]+>/g, ""),
      m[2]
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    ]);
    expect(rows).toEqual([
      ["Current", "$5,600 $5,600"],
      ["Model switch", "−$4,900 $700"],
      ["Routing", "−$158 $543"],
      ["Caching", "— none $543"],
      ["Batch", "— none $543"],
      ["Optimised", "$543 $543"],
    ]);
  });

  it("with no lever saving, says so in one sentence instead of a chart, and keeps the table", () => {
    const page = html(
      totals({ downgrade: 0, routing: 0, caching: 0, batch: 1e-9 }),
    );
    expect(page).toContain(
      "No lever lowers this spend, so there is nothing to chart.",
    );
    expect(page).not.toContain('role="slider"');
    expect(page).toContain("Savings by lever as a table");
  });
});
