import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { engineData } from "@/data";
import { inputOnly } from "@/data/types";
import * as copy from "./landing";
import Home, { metadata } from "./page";

// The form is a client component with its own words and tests; only the
// landing copy around it is checked here.
vi.mock("@/components/form/Calculator", () => ({ Calculator: () => null }));
// So is the live demo; its words are checked in demo.test.ts.
vi.mock("@/components/home/HeroDemo", () => ({ HeroDemo: () => null }));
vi.mock("@/components/home/PromptBox", () => ({
  PromptBox: (p: { cta: string; note: string }) =>
    createElement("div", null, createElement("p", null, p.cta), p.note),
}));
vi.mock("@/components/motion/RollingNumber", () => ({
  RollingNumber: (p: { value: string }) => p.value,
}));

const {
  FAQ,
  FOOTER,
  HEADLINE,
  MOCKED,
  MOCKED_NOTE,
  QUOTES,
  SITE_NAME,
  STEPS,
  SUBHEADLINE,
  TITLE,
} = copy;

const words = (s: string) => s.trim().split(/\s+/).length;

// Every string exported by landing.ts, however deeply nested.
const strings = (v: unknown): string[] =>
  typeof v === "string"
    ? [v]
    : typeof v === "object" && v !== null
      ? Object.values(v).flatMap(strings)
      : [];
const copyStrings = new Set(strings(copy));

// The rendered page's text nodes, entities decoded. Attribute text
// (aria-label, title, alt, placeholder) is not checked: the landing copy
// around the form has none.
const html = renderToStaticMarkup(createElement(Home));
const shown = html
  .split(/<[^>]*>/)
  .map((t) =>
    t
      .replaceAll("&#x27;", "'")
      .replaceAll("&quot;", '"')
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&")
      .trim(),
  )
  .filter(Boolean);

test("the headline is at most 10 words and the subheadline at most 25 (the brief's limits)", () => {
  expect(words(HEADLINE)).toBeLessThanOrEqual(10);
  expect(words(SUBHEADLINE)).toBeLessThanOrEqual(25);
});

test("the FAQ has five questions, including the two the brief requires", () => {
  const questions = FAQ.map((f) => f.q);
  expect(questions).toHaveLength(5);
  expect(questions).toContain("Is my data stored?");
  expect(questions).toContain("How accurate is this?");
});

// Claims the code must back: the email is only tried (a send limit can
// refuse it, or email may not be set up) and never counted (two submits at
// the same instant can both send), and what the engine does with long
// prompts, context windows and short cached prefixes.
test("the FAQ states the email, long-prompt and caching rules as the code has them", () => {
  const answer = (q: string) => FAQ.find((f) => f.q === q)?.a.join("\n") ?? "";
  const stored = answer("Is my data stored?");
  expect(stored).toContain(
    "We try to email you your report's link, through our email provider, Resend.",
  );
  expect(stored).not.toMatch(/one email|at most|you are sent/i);
  // The helper calls OpenAI directly when OPENAI_API_KEY is set, the
  // deployment's setup (src/intake/call.ts), with store: false; abuse
  // monitoring is OpenAI's own and is not turned off by it.
  expect(stored).toContain(
    "“Grade my LLM bill” sends your description once to OpenAI's API, which turns it into form fields. Our server does not save the description, and we ask OpenAI not to store it; OpenAI may still keep it in its abuse-monitoring logs for up to 30 days, or longer if the law requires it or it is needed to protect its services or others from harm.",
  );
  expect(stored).not.toMatch(/gateway/i);
  // Each of the two longest answers opens with a short one of its own.
  const first = (q: string) => FAQ.find((f) => f.q === q)?.a[0] ?? "";
  expect(first("Is my data stored?")).toBe(
    "Yes: your report is saved so its link keeps working, and anyone with the link can open it. Your email and company are kept in a separate private table and never appear on it.",
  );
  expect(first("How accurate is this?")).toBe(
    "As accurate as the averages you type in: the math is plain code, and every price links to the provider's own page. Which model is good enough comes from public leaderboards, so test on your own prompts before you switch.",
  );
  const accuracy = answer("How accurate is this?");
  expect(accuracy.match(/As accurate as the averages/g)).toHaveLength(1);
  const [, , , , limits, readings] =
    FAQ.find((f) => f.q === "How accurate is this?")?.a ?? [];
  expect(limits).toBe(
    "Your token counts are used for every model, though tokenizers and reasoning output differ between models, so a figure can move either way. A prompt past a provider's long-prompt threshold is priced at the higher rate, no other model is recommended for requests that would not fit its context window or published input limit, and if your requests would not fit the model you run today, the form asks you to correct the line.",
  );
  expect(readings).toBe(
    "Where a provider does not publish a number or words a rule two ways, today's setup is priced at the reading that makes today's bill lowest and every alternative at a cautious one (except that a recommendation from your model's provider, at list prices no higher, shares that reading on each point your model leaves open too), so these readings never make today's bill look higher, though an alternative can still cost more than shown. Routing shares are conservative judgments, with none for agentic work. Three more things can still make a saving look too high: every request in a line is assumed to share one cached prefix, a recommendation from your model's provider is assumed to hit the cache inside a batch as often as your model does, and when part of a line is routed away from a model with no published cache lifetime, the saving can be high by up to about 5% of the caching discount today's bill gets on that line. DeepSeek's cheaper off-peak hours are counted only at today's reading; PRICING_SOURCES.md lists every assumption in full.",
  );
  // At most six sentences between them, for a reader who distrusts
  // calculators; the full list is PRICING_SOURCES.md.
  expect(`${limits} ${readings}`.match(/[.!?](\s|$)/g)).toHaveLength(6);
  // The engine no longer prices today's setup with a 5-minute lifetime or
  // without caching on batched requests (cost.ts `Reading`).
  expect(accuracy).not.toMatch(/5-minute|no caching on batched/);
  expect(accuracy).not.toContain("Also not modelled");
  // Today's model stays in the report even past either limit.
  expect(accuracy).not.toMatch(/is never recommended/);
  // "Keep GPT-4o" is a recommendation the report can make; switching to an
  // older model is not.
  const coverage = answer("Which providers and models does it cover?");
  expect(coverage).toContain(
    "The others can be entered as what you run today, but the tool never recommends switching to one.",
  );
  expect(coverage).not.toMatch(/never recommended/);
  const rated = engineData.snapshot.models.filter((m) => !inputOnly(m));
  expect(coverage).toContain(`We have rated ${rated.length} of them`);
  // The call: a booking link, or a stored request a person follows up; the
  // tool sends no such email itself (server/leads.ts stores wants_call only).
  expect(stored).toContain(
    "If you ask for a call, you get a link to book it, or the request is saved for a person at Meterline to follow up by email; the tool does not send that itself.",
  );
  expect(stored).not.toMatch(/Meterline emails you/);
});

test("LANDING_COPY.md holds every string in landing.ts, word for word", () => {
  const md = readFileSync(
    new URL("../../LANDING_COPY.md", import.meta.url),
    "utf8",
  );
  for (const s of copyStrings) expect(md).toContain(s);
});

// The "How it works" step numbers, rendered from the list position.
const stepNumbers = new Set(STEPS.map((_, i) => String(i + 1)));

test("the page shows no text of its own: every text node is a landing.ts string or a step number", () => {
  for (const t of shown)
    expect(copyStrings.has(t) || stepNumbers.has(t), t).toBe(true);
});

test("the page shows every landing.ts string but the tab title, the site name and the footer's link addresses", () => {
  const notShown = new Set([
    TITLE,
    SITE_NAME,
    ...FOOTER.links.map((l) => l.href),
  ]);
  for (const s of copyStrings)
    if (!notShown.has(s)) expect(shown, s).toContain(s);
  // Named, because Open Graph reuses them and they must still be on the page.
  expect(shown).toContain(HEADLINE);
  expect(shown).toContain(SUBHEADLINE);
});

test("the page's metadata comes from landing.ts", () => {
  const { title, description, openGraph, twitter } = metadata;
  const og = openGraph as {
    title: string;
    description: string;
    siteName: string;
  };
  const tw = twitter as { title: string; description: string };
  for (const s of [
    title,
    description,
    og.title,
    og.description,
    og.siteName,
    tw.title,
    tw.description,
  ])
    expect(copyStrings.has(s as string), String(s)).toBe(true);
});

test("the social proof is labelled as mocked on the page: the Mocked tag, its note, and every attribution", () => {
  expect(shown).toContain(MOCKED);
  expect(shown).toContain(MOCKED_NOTE);
  for (const q of QUOTES) {
    expect(q.who).toMatch(/\(mocked\)$/);
    expect(shown).toContain(q.who);
  }
});
