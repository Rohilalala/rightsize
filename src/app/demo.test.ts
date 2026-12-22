import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { engineData } from "@/data";
import { DEMO_LINES, DEMO_WORDS, demoSteps, sampleSentence } from "./demo";
import { PROMPT_WORDS } from "./prompt";

const TASKS: Record<string, string> = {
  "support bot": "chat",
  "call summariser": "summarisation",
  "ticket tagger": "classification",
  "docs Q&A bot": "rag",
  "code reviewer": "code",
};
// What each sentence ending states: "most of it" is 80%, "a long shared
// system prompt" is long prompts of which 80% repeats.
const DETAILS: Record<string, [string, number, number]> = {
  "with medium-length prompts": ["medium", 0, 0],
  "with a long shared system prompt": ["long", 0.8, 0],
  "and most of it can wait overnight": ["medium", 0, 0.8],
};

test("every sample sentence states the workload that is priced", () => {
  for (const { words, ...line } of DEMO_LINES) {
    const model = engineData.snapshot.models.find((m) => m.id === line.modelId);
    expect(words.model).toBe(model?.name);
    expect(words.volume).toBe(line.requestsPerMonth.toLocaleString("en-US"));
    expect(TASKS[words.task]).toBe(line.task);
    expect(DETAILS[words.detail]).toEqual([
      line.length,
      line.cachedPrefixShare,
      line.batchableShare,
    ]);
  }
});

test("the samples show an A, a D or F, at least three letters, and every lever's colour", () => {
  const steps = demoSteps();
  const letters = new Set(steps.map((s) => s.letter));
  expect(letters.size).toBeGreaterThanOrEqual(3);
  expect(letters).toContain("A");
  expect(letters.has("D") || letters.has("F")).toBe(true);
  for (const { lever } of steps[0].savings)
    expect(
      steps.some((s) =>
        s.savings.some((x) => x.lever === lever && x.value > 0.005),
      ),
      lever,
    ).toBe(true);
  // The strip draws today's bill as what is still paid plus what each cuts.
  for (const s of steps)
    expect(
      s.optimised + s.savings.reduce((t, x) => t + x.value, 0),
    ).toBeCloseTo(s.current, 6);
});

test("LANDING_COPY.md holds the demo's and the prompt box's words", () => {
  const md = readFileSync(
    new URL("../../LANDING_COPY.md", import.meta.url),
    "utf8",
  );
  const { sentence: _, levers, ...rest } = DEMO_WORDS;
  const { parts, splitOptions, ...prompt } = PROMPT_WORDS;
  for (const text of [
    ...Object.values(rest),
    ...Object.values(levers),
    ...Object.values(prompt),
    ...splitOptions.flatMap((o) => [o.label, o.hint, o.add]),
    ...Object.values(parts).flatMap((p) => [
      p.name,
      p.ask,
      p.why,
      p.retry,
      ...[p.note, p.gap, p.unclear].filter((x) => x !== undefined),
      ...p.options.flatMap((o) => [
        o.label,
        o.add,
        ...(o.hint ? [o.hint] : []),
      ]),
    ]),
  ])
    expect(md).toContain(text);
  for (const { words } of DEMO_LINES)
    expect(md).toContain(sampleSentence(words));
});
