import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ShareBar } from "./ShareBar";

// ShareBar knows nothing about who is looking, so the creator and every
// visitor get the same call to action. This fails if it is removed or put
// behind a prop the page does not pass.
it("always offers 'Grade your own LLM bill', linking home", () => {
  const html = renderToStaticMarkup(
    createElement(ShareBar, {
      url: "https://rightsize.example/r/AbCdEfGhIjKl",
      text: "My LLM bill got an F.",
      idPrefix: "report-AbCdEfGhIjKl",
    }),
  );
  expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Grade your own LLM bill<\/a>/);
  // One sentence directly above the one button, for a visitor who came from
  // someone else's shared link.
  expect(html).toMatch(
    /<p[^>]*>Describe your workload and get a graded report like this one\.<\/p><a [^>]*href="\/"[^>]*>Grade your own LLM bill<\/a>/,
  );
  expect(html.match(/Grade your own LLM bill/g)).toHaveLength(1);
  expect(html).toContain('aria-labelledby="report-AbCdEfGhIjKl-share"');
  expect(html).toContain('id="report-AbCdEfGhIjKl-share"');
});

// The public link shows the whole workload, free-text labels included (a
// label can hold a company name); only the lead form's fields stay private.
it("says the link shows everything entered for the workload, and what it never shows", () => {
  const html = renderToStaticMarkup(
    createElement(ShareBar, {
      url: "https://rightsize.example/r/AbCdEfGhIjKl",
      text: "My LLM bill got an F.",
      idPrefix: "report-AbCdEfGhIjKl",
    }),
  );
  expect(html).toContain(
    "This link shows everything entered for the workload, labels included, and the results. It never shows the email, company or role from the form above.",
  );
  expect(html).not.toMatch(/models, volumes and savings/);
});
