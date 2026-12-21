import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { engineData } from "@/data";
import { runEngine } from "@/engine";
import { workloadSchema } from "@/schema/workload";
import stored from "@/server/fixtures/stored-result-v1.json";
import { EfficientBlock } from "./HonestBlocks";
import { Report } from "./Report";
import { modelNamesFrom } from "./view";

const workload = workloadSchema.parse(stored.workload);
const result = runEngine(workload, engineData);

// The report (with its Meterline block) plus the efficient block, which this
// fixture does not show.
function markup(idPrefix: string): string {
  return [
    createElement(Report, {
      result,
      workload,
      modelNames: modelNamesFrom(engineData.snapshot),
      idPrefix,
    }),
    createElement(EfficientBlock, { standing: "efficient", idPrefix }),
  ]
    .map((el) => renderToStaticMarkup(el))
    .join("");
}

const ids = (html: string) =>
  [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const refs = (html: string) =>
  [
    ...html.matchAll(/(?:aria-labelledby|headers)="([^"]+)"|href="#([^"]+)"/g),
  ].flatMap((m) => (m[1] ?? m[2]).split(" "));

// Next can keep two report pages alive at once, so no element ID may repeat
// between reports, and every reference must still find its target.
describe("report element IDs", () => {
  const a = markup("report-AAAAAAAAAAAA");
  const b = markup("report-BBBBBBBBBBBB");

  it("all carry the report's prefix, once each", () => {
    const all = ids(a);
    for (const part of [
      "grade",
      "meterline",
      "efficient",
      "line-0",
      "formulas",
    ])
      expect(all).toContain(`report-AAAAAAAAAAAA-${part}`);
    for (const id of all) expect(id).toMatch(/^report-AAAAAAAAAAAA-/);
    expect(new Set(all).size).toBe(all.length);
  });

  it("never repeat between two reports", () => {
    const other = new Set(ids(b));
    for (const id of ids(a)) expect(other.has(id)).toBe(false);
  });

  it("are the targets of every label, header and in-page link", () => {
    const own = new Set(ids(a));
    const targets = refs(a);
    expect(targets).toContain("report-AAAAAAAAAAAA-formulas");
    // #save has no target until the lead form lands (app/CLAUDE.md).
    for (const t of targets.filter((t) => t !== "save"))
      expect(own.has(t)).toBe(true);
  });
});
