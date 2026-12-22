import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { engineData } from "@/data";
import type { EngineResult } from "@/engine";
import { runEngine } from "@/engine";
import { workloadSchema } from "@/schema/workload";
import stored from "@/server/fixtures/stored-result-v1.json";
import { EfficientBlock } from "./HonestBlocks";
import { LeadForm } from "./LeadForm";
import { Report } from "./Report";
import { leadFormFor, modelNamesFrom } from "./view";

// LeadForm is a client component calling a Server Action; only its markup
// is rendered here.
vi.mock("@/app/actions", () => ({ saveLead: vi.fn() }));

const workload = workloadSchema.parse(stored.workload);
const result = runEngine(workload, engineData);

// The report (with its Meterline block) plus the efficient block, which this
// fixture does not show, and the lead form below them, as on the page.
// The cost chart (a client component) takes its one ID from React's useId,
// which is unique per mounted report in the browser; each render here gets
// the report's prefix as React's identifierPrefix to stand for that.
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
    .map((el) => renderToStaticMarkup(el, { identifierPrefix: `${idPrefix}-` }))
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
// between reports, and every reference must still find its target. The lead
// form's section is `{prefix}-save`, the target of the report's two links.
describe("report element IDs", () => {
  const a = markup("report-AAAAAAAAAAAA");
  const b = markup("report-BBBBBBBBBBBB");

  it("all carry the report's prefix, once each, the form's included", () => {
    const all = ids(a);
    for (const part of [
      "grade",
      "meterline",
      "efficient",
      "line-0",
      "formulas",
      "save",
      "lead-heading",
      "lead-email",
    ])
      expect(all).toContain(`report-AAAAAAAAAAAA-${part}`);
    // React wraps a useId ID in underscores: "_report-AAAAAAAAAAAA-R_3k_".
    for (const id of all) expect(id).toMatch(/^_?report-AAAAAAAAAAAA-/);
    expect(new Set(all).size).toBe(all.length);
  });

  it("never repeat between two reports", () => {
    const other = new Set(ids(b));
    expect(ids(a).filter((id) => other.has(id))).toEqual([]);
  });

  it("are the targets of every label, header and in-page link", () => {
    const own = new Set(ids(a));
    const targets = refs(a);
    expect(targets).toContain("report-AAAAAAAAAAAA-formulas");
    for (const t of targets) expect(own.has(t)).toBe(true);
  });

  it("send both lead links to the form of the same report", () => {
    for (const [prefix, html] of [
      ["report-AAAAAAAAAAAA", a],
      ["report-BBBBBBBBBBBB", b],
    ]) {
      const form = html.match(
        /<section id="([^"]+)"[^>]*><h2[^>]*>Email me this report/,
      )?.[1];
      expect(form).toBe(`${prefix}-save`);
      for (const text of [
        "Tell me when prices drop for my stack",
        "Book a call with Meterline",
      ])
        expect(html).toMatch(new RegExp(`<a href="#${form}"[^>]*>${text}</a>`));
    }
  });
});

// The page's text, tags removed (a figure sits in its own span) and the
// apostrophe React escapes put back.
const text = (r: EngineResult) =>
  renderToStaticMarkup(
    createElement(Report, {
      result: r,
      workload,
      modelNames: modelNamesFrom(engineData.snapshot),
      idPrefix: "report-AAAAAAAAAAAA",
    }),
  )
    .replace(/<[^>]+>/g, "")
    .replaceAll("&#x27;", "'");

// The engine routes a share of all requests: the share judged easy.
it("a routed line says the easy share of requests goes to the routed model", () => {
  const routed = {
    ...result,
    lines: result.lines.map((l, i) =>
      i === 0 ? { ...l, routedModelId: "gpt-6-luna", routedShare: 0.3 } : l,
    ),
  };
  expect(text(routed)).toContain(
    "Route the easy 30% of requests to GPT-6 Luna.",
  );
});

it("the Meterline block names its discount and nothing outside the tool", () => {
  const prominent = {
    ...result,
    flags: { ...result.flags, meterlineProminent: true },
  };
  const page = text(prominent);
  expect(page).toContain(
    "Assumes Meterline's discount is a flat 20% off list price.",
  );
  expect(page).not.toMatch(/brief|assignment|take-home/i);
});

// The efficient block offers a stored request, not an alert nothing sends.
it("the efficient block says the request is kept and not automated yet", () => {
  expect(markup("report-AAAAAAAAAAAA")).toContain(
    "Prices change often. Below you can leave a request to be told when they drop for the models you use; those emails are not automated yet.",
  );
});

// One decision for the links in the report and the form under it
// (leadFormFor): the price-drop link shows exactly when the form is the
// price-drop variant, "Book a call" exactly when the form offers the call.
describe("the report's lead links and the form agree", () => {
  const state = (
    letter: EngineResult["grade"]["letter"],
    efficient: boolean,
    prominent: boolean,
    monthlySavings: number,
  ): EngineResult => ({
    ...result,
    grade: { ...result.grade, letter },
    flags: { efficient, meterlineProminent: prominent },
    totals: {
      ...result.totals,
      monthlySavings,
      meterlineSaving: prominent ? 1236 : 2,
    },
  });
  it.each([
    ["savings, Meterline quiet", state("C", false, false, 400)],
    ["savings, Meterline prominent", state("C", false, true, 4000)],
    ["efficient, Meterline quiet", state("A", true, false, 12)],
    ["efficient, committed capacity", state("A", true, true, 12)],
    ["small stakes, Meterline quiet", state("B", true, false, 30)],
  ])("%s", (_, r) => {
    const idPrefix = "report-AAAAAAAAAAAA";
    const lead = leadFormFor(r);
    const page = [
      createElement(Report, {
        result: r,
        workload,
        modelNames: modelNamesFrom(engineData.snapshot),
        idPrefix,
      }),
      createElement(LeadForm, {
        reportId: "AAAAAAAAAAAA",
        variant: lead.variant,
        offerCall: lead.offerCall,
        meetingUrl: null,
        idPrefix,
      }),
    ]
      .map((el) => renderToStaticMarkup(el))
      .join("");
    const link = (text: string) =>
      new RegExp(`<a href="#${idPrefix}-save"[^>]*>${text}</a>`).test(page);
    expect(link("Tell me when prices drop for my stack")).toBe(
      lead.variant === "price_alert",
    );
    expect(link("Book a call with Meterline")).toBe(lead.offerCall);
    expect(page.includes('type="checkbox"')).toBe(lead.offerCall);
  });
});

// A line's label is the visitor's own words, on a public page.
it("a label that looks like HTML is shown as text", () => {
  const label = "<img src=x onerror=alert(1)>";
  const html = renderToStaticMarkup(
    createElement(Report, {
      result,
      workload: {
        lines: workload.lines.map((l, i) => (i === 0 ? { ...l, label } : l)),
      },
      modelNames: modelNamesFrom(engineData.snapshot),
      idPrefix: "report-AAAAAAAAAAAA",
    }),
  );
  expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  expect(html).not.toContain("<img src=x");
});
