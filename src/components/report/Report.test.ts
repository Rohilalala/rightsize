import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { engineData } from "@/data";
import { runEngine } from "@/engine";
import { workloadSchema } from "@/schema/workload";
import stored from "@/server/fixtures/stored-result-v1.json";
import { EfficientBlock } from "./HonestBlocks";
import { LeadForm } from "./LeadForm";
import { Report } from "./Report";
import { modelNamesFrom } from "./view";

// LeadForm is a client component calling a Server Action; only its markup
// is rendered here.
vi.mock("@/app/actions", () => ({ saveLead: vi.fn() }));

const workload = workloadSchema.parse(stored.workload);
const result = runEngine(workload, engineData);

// The report (with its Meterline block) plus the efficient block, which this
// fixture does not show, and the lead form below them, as on the page.
function markup(idPrefix: string): string {
  return [
    createElement(Report, {
      result,
      workload,
      modelNames: modelNamesFrom(engineData.snapshot),
      idPrefix,
    }),
    createElement(EfficientBlock, { standing: "efficient", idPrefix }),
    createElement(LeadForm, {
      reportId: "AAAAAAAAAAAA",
      variant: "save_report",
      offerCall: true,
      meetingUrl: null,
      idPrefix,
    }),
  ]
    .map((el) => renderToStaticMarkup(el))
    .join("");
}

const ids = (html: string) =>
  [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const refs = (html: string) =>
  [
    ...html.matchAll(
      /(?:aria-labelledby|aria-describedby|headers|for)="([^"]+)"|href="#([^"]+)"/g,
    ),
  ].flatMap((m) => (m[1] ?? m[2]).split(" "));

// Next can keep two report pages alive at once, so no element ID may repeat
// between reports, and every reference must still find its target. The one
// fixed ID is the lead form's `save`, the target of the report's #save links.
describe("report element IDs", () => {
  const a = markup("report-AAAAAAAAAAAA");
  const b = markup("report-BBBBBBBBBBBB");

  it("all carry the report's prefix, once each, except the form's `save`", () => {
    const all = ids(a);
    for (const part of [
      "grade",
      "meterline",
      "efficient",
      "line-0",
      "formulas",
      "lead-heading",
      "lead-email",
    ])
      expect(all).toContain(`report-AAAAAAAAAAAA-${part}`);
    expect(all.filter((id) => !id.startsWith("report-AAAAAAAAAAAA-"))).toEqual([
      "save",
    ]);
    expect(new Set(all).size).toBe(all.length);
  });

  it("never repeat between two reports, except `save`", () => {
    const other = new Set(ids(b));
    expect(ids(a).filter((id) => other.has(id))).toEqual(["save"]);
  });

  it("are the targets of every label, header and in-page link, #save included", () => {
    const own = new Set(ids(a));
    const targets = refs(a);
    expect(targets).toContain("report-AAAAAAAAAAAA-formulas");
    expect(targets).toContain("save");
    for (const t of targets) expect(own.has(t)).toBe(true);
  });
});
