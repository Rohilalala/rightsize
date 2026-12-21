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
  expect(html).toContain('aria-labelledby="report-AbCdEfGhIjKl-share"');
  expect(html).toContain('id="report-AbCdEfGhIjKl-share"');
});
