import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LeadForm } from "./LeadForm";

// The markup the server sends, before any JavaScript runs.
vi.mock("@/app/actions", () => ({ saveLead: vi.fn() }));
const html = renderToStaticMarkup(
  createElement(LeadForm, {
    reportId: "abcdefghijkl",
    variant: "save_report",
    offerCall: true,
    meetingUrl: null,
    idPrefix: "report-abcdefghijkl",
  }),
);

// Every ID but the fixed `save` (the target of the report's #save links)
// carries the report's prefix, as the rest of the report page does.
test("its element IDs carry the report's prefix, except `save`", () => {
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  expect(all[0]).toBe("save");
  expect(all.length).toBeGreaterThan(5);
  for (const id of all.slice(1))
    expect(id).toMatch(/^report-abcdefghijkl-lead-/);
  expect(new Set(all).size).toBe(all.length);
});

// Without JavaScript (or before hydration) the browser submits the form
// itself; as GET it would put the email, company and role in the URL,
// history and request logs.
test("the form submits as POST", () => {
  expect(html).toMatch(/<form [^>]*method="post"/);
});

// The report page must not load zod: the form's modules may import the
// schema or the workload form's Field.tsx for types only. (The production
// build's chunk list is the full proof; this catches it at test time.)
test.each([
  "src/components/report/LeadForm.tsx",
  "src/components/report/leadOutcome.ts",
  "src/components/formParts.tsx",
  "src/components/control.ts",
  "src/schema/leadLimits.ts",
])("%s imports no schema, zod or workload-form module as a value", (file) => {
  const values = [
    ...readFileSync(file, "utf8").matchAll(
      /^import (?!type )[^;]*?from "([^"]+)"/gm,
    ),
  ].map((m) => m[1]);
  for (const from of values)
    expect(from).not.toMatch(
      /schema\/workload|form\/Field|form\/draft|^zod$|schema\/labels/,
    );
});

// The price-alert variant asks for a stored request; nothing sends a
// price-change email yet, so the form must not promise one.
test("the price-alert form says the request is kept and not automated yet", () => {
  const alert = renderToStaticMarkup(
    createElement(LeadForm, {
      reportId: "abcdefghijkl",
      variant: "price_alert",
      offerCall: false,
      meetingUrl: null,
      idPrefix: "report-abcdefghijkl",
    }),
  );
  expect(alert).toContain(">Tell me when prices drop for my stack</h2>");
  expect(alert).toContain(
    "Ask to be told when a price change would move this report. We keep your request with your email; price-change emails are not automated yet.",
  );
  expect(alert).not.toMatch(/we (will )?email you when|will tell you when/i);
});

test("the honeypot has a name and autocomplete no autofill fills", () => {
  const input = html.match(/<input [^>]*name="rs_extra"[^>]*>/)?.[0] ?? "";
  // React writes `autoComplete`; HTML attribute names ignore case.
  expect(input).toMatch(/autocomplete="off"/i);
  expect(input).toContain('tabindex="-1"');
  expect(html).not.toMatch(/name="(website|url|homepage)"/);
});
