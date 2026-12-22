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

// Every ID carries the report's prefix, as on the rest of the report page;
// the form's own section is `{prefix}-save`, the target of the report's links.
test("its element IDs carry the report's prefix, the section's being `-save`", () => {
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  expect(all[0]).toBe("report-abcdefghijkl-save");
  expect(all.length).toBeGreaterThan(5);
  for (const id of all.slice(1))
    expect(id).toMatch(/^report-abcdefghijkl-lead-/);
  expect(new Set(all).size).toBe(all.length);
});

// A send limit can refuse the email, or email may not be set up: the intro
// promises an attempt, never a sent email or a count.
test("the save-report intro promises only to try to email the link", () => {
  expect(html).toContain("We will try to email you the link to this report.");
  expect(html).not.toMatch(/we send|one email/i);
});

// Without JavaScript (or before hydration) the browser submits the form
// itself; as GET it would put the email, company and role in the URL,
// history and request logs.
test("the form submits as POST", () => {
  expect(html).toMatch(/<form [^>]*method="post"/);
});

// Without JavaScript the posted form comes back with nothing saved.
test("the form says that saving needs JavaScript", () => {
  const noscript = html.match(
    /<form .*<noscript>(.*?)<\/noscript>.*<\/form>/,
  )?.[1];
  expect(noscript).toContain(
    "Saving by email needs JavaScript. This page&#x27;s address is your report, so you can keep that instead.",
  );
});

// (The report page's import rules are tested in app/r/[id]/client-imports.test.ts.)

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

// The price-drop form with the call checkbox says what the box is for.
const CALL_LINE = "To ask for a call with Meterline, tick the box below.";
test.each([
  ["price_alert", true, true],
  ["price_alert", false, false],
  ["save_report", true, false],
  ["save_report", false, false],
] as const)("%s with offerCall %s shows the call line: %s", (variant, offerCall, shown) => {
  const markup = renderToStaticMarkup(
    createElement(LeadForm, {
      reportId: "abcdefghijkl",
      variant,
      offerCall,
      meetingUrl: null,
      idPrefix: "report-abcdefghijkl",
    }),
  );
  expect(markup.includes(CALL_LINE)).toBe(shown);
});

test("the honeypot has a name and autocomplete no autofill fills", () => {
  const input = html.match(/<input [^>]*name="rs_extra"[^>]*>/)?.[0] ?? "";
  // React writes `autoComplete`; HTML attribute names ignore case.
  expect(input).toMatch(/autocomplete="off"/i);
  expect(input).toContain('tabindex="-1"');
  expect(html).not.toMatch(/name="(website|url|homepage)"/);
});
