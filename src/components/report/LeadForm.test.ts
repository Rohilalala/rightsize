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
  }),
);

// Without JavaScript (or before hydration) the browser submits the form
// itself; as GET it would put the email, company and role in the URL,
// history and request logs.
test("the form submits as POST", () => {
  expect(html).toMatch(/<form [^>]*method="post"/);
});

test("the honeypot has a name and autocomplete no autofill fills", () => {
  const input = html.match(/<input [^>]*name="rs_extra"[^>]*>/)?.[0] ?? "";
  // React writes `autoComplete`; HTML attribute names ignore case.
  expect(input).toMatch(/autocomplete="off"/i);
  expect(input).toContain('tabindex="-1"');
  expect(html).not.toMatch(/name="(website|url|homepage)"/);
});
