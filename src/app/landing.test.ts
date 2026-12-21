import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import * as copy from "./landing";
import Home, { metadata } from "./page";

// The form is a client component with its own words and tests; only the
// landing copy around it is checked here.
vi.mock("@/components/form/Calculator", () => ({ Calculator: () => null }));

const { FAQ, HEADLINE, MOCKED, MOCKED_NOTE, QUOTES, SUBHEADLINE } = copy;

const words = (s: string) => s.trim().split(/\s+/).length;

// Every string exported by landing.ts, however deeply nested.
const strings = (v: unknown): string[] =>
  typeof v === "string"
    ? [v]
    : typeof v === "object" && v !== null
      ? Object.values(v).flatMap(strings)
      : [];
const copyStrings = new Set(strings(copy));

// The rendered page's text nodes, entities decoded.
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

test("LANDING_COPY.md holds every string in landing.ts, word for word", () => {
  const md = readFileSync(
    new URL("../../LANDING_COPY.md", import.meta.url),
    "utf8",
  );
  for (const s of copyStrings) expect(md).toContain(s);
});

test("the page shows no text of its own: every text node is a landing.ts string (or a step number)", () => {
  for (const t of shown)
    expect(copyStrings.has(t) || /^\d+$/.test(t), t).toBe(true);
});

test("the page shows every landing.ts string that is not metadata or a link address", () => {
  const meta = new Set(strings(metadata));
  for (const s of copyStrings)
    if (!meta.has(s) && !s.startsWith("https://"))
      expect(shown, s).toContain(s);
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
