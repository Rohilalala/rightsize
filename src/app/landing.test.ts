import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  CTA,
  CTA_NOTE,
  FAQ,
  HEADLINE,
  MOCKED_NOTE,
  QUOTES,
  STEPS,
  SUBHEADLINE,
  TITLE,
} from "./landing";

const words = (s: string) => s.trim().split(/\s+/).length;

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

test("LANDING_COPY.md holds every string the page shows, word for word", () => {
  const md = readFileSync(
    new URL("../../LANDING_COPY.md", import.meta.url),
    "utf8",
  );
  const shown = [
    TITLE,
    HEADLINE,
    SUBHEADLINE,
    CTA,
    CTA_NOTE,
    MOCKED_NOTE,
    ...STEPS.flatMap((s) => [s.title, s.body]),
    ...QUOTES.flatMap((q) => [q.text, q.who]),
    ...FAQ.flatMap((f) => [f.q, ...f.a]),
  ];
  for (const s of shown) expect(md).toContain(s);
});
