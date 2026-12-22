import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEMO_LINES, sampleSentence } from "@/app/demo";
import { PROMPT_WORDS } from "@/app/prompt";
import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { BLANK, NEEDED, SPOT_KEYS, spot } from "./spot";

const models = modelChoices(snapshot);
const found = (text: string) => spot(text, models).found;

test("a full description lights every part, in the writer's own terms", () => {
  expect(
    found(
      "Support bot on GPT-6.3 Astra, 100,000 requests a month, 1,500 tokens in and 400 tokens out, same system prompt every time, good enough quality, replies in real time.",
    ),
  ).toEqual({
    model: "GPT-6.3 Astra",
    requests: "100,000 a month",
    provider: "OpenAI",
    task: "Chat",
    input: "1,500 tokens",
    output: "400 tokens",
    quality: "Good enough",
    repeats: "Yes",
    wait: "No",
  });
});

test("nothing written, nothing found", () => {
  for (const text of ["", "hello", "   "])
    expect(Object.values(found(text)).filter(Boolean)).toEqual([]);
});

test("every priced model is found by its name, however it is typed, and never as a longer or shorter one", () => {
  for (const m of models)
    for (const written of [
      m.name,
      m.name.toLowerCase(),
      m.name.replaceAll("-", " "),
    ])
      expect(found(`We use ${written}, mostly.`).model, written).toBe(m.name);
  expect(found("on Sonnet 5.5").model).toBe("Claude Sonnet 5.5");
  expect(found("GPT-4o and GPT-4o mini").model).toMatch(/\+1$/);
});

test("a model family we cannot price is a prompt for the version, not a find", () => {
  for (const text of ["GPT-4-class models", "Llama 3.1 70B", "we use Claude"]) {
    const s = spot(text, models);
    expect(s.found.model, text).toBeUndefined();
    expect(s.vagueModel, text).toBe(true);
    expect(s.found.provider, text).toBeDefined();
  }
  expect(spot("a support bot", models).vagueModel).toBe(false);
});

test("volumes are found; money, tokens, users and version numbers are not volumes", () => {
  const cases: [string, string | undefined][] = [
    ["about 40k chats a month", "40k a month"],
    ["3,000 API calls a day", "3,000 a day"],
    ["2 to 3 million calls a month", "3 million a month"],
    ["50 requests/min", "50 a min"],
    ["We tag 200k tickets every night", "200k every night"],
    ["a nightly job that tags 200k tickets", "200k nightly"],
    ["1.2 million support tickets a year", "1.2 million a year"],
    ["we spend $3,000 a month", undefined],
    ["5M tokens a month", undefined],
    ["40k users a month", undefined],
    ["Claude Haiku 5.5 every day", undefined],
    ["GPT-5 every day", undefined],
    ["1,500 tokens per request", undefined],
  ];
  for (const [text, want] of cases)
    expect(found(text).requests, text).toBe(want);
});

test("prompt and answer sizes are told apart", () => {
  const cases: [string, string | undefined, string | undefined][] = [
    ["700 tokens in and 300 tokens out", "700 tokens", "300 tokens"],
    ["1,500 in / 400 out", "1,500 tokens", "400 tokens"],
    ["6k-token prompts, short answers", "6k tokens", "short"],
    [
      "Each prompt is about 12,000 tokens and each summary about 900 tokens.",
      "12,000 tokens",
      "900 tokens",
    ],
    [
      "average input tokens 1500, output tokens 400",
      "1500 tokens",
      "400 tokens",
    ],
    ["a long system prompt", "long", undefined],
    ["40k requests a month", undefined, undefined],
  ];
  for (const [text, input, output] of cases) {
    expect(found(text).input, text).toBe(input);
    expect(found(text).output, text).toBe(output);
  }
});

// The AI helper's own evaluation set says what each description states; the
// live check must agree on whether a volume and a priced model are there.
// Spanish and transliterated Hindi are the helper's job, not the patterns'.
test("agrees with the AI helper's evaluation set on what is stated", () => {
  const file = JSON.parse(
    readFileSync(
      new URL("../../../scripts/intake-samples.json", import.meta.url),
      "utf8",
    ),
  );
  const samples: {
    id?: string;
    name?: string;
    description: string;
    expect: {
      checks?: { requestsPerMonth?: number | null; modelId?: string }[];
    };
  }[] = Array.isArray(file) ? file : file.samples;
  let checked = 0;
  for (const s of samples) {
    const id = s.id ?? s.name ?? "";
    if (/spanish|hindi|users|shared-total/.test(id)) continue;
    const checks = s.expect.checks ?? [];
    const volume = checks.some((c) => typeof c.requestsPerMonth === "number");
    expect(found(s.description).requests !== undefined, id).toBe(volume);
    const stated = checks.find((c) => c.modelId)?.modelId;
    if (stated)
      expect(found(s.description).model, id).toBe(
        models.find((m) => m.id === stated)?.name,
      );
    checked++;
  }
  expect(checked).toBeGreaterThan(8);
});

test("the home page's own examples name everything needed", () => {
  for (const l of DEMO_LINES) {
    const f = found(sampleSentence(l.words));
    for (const key of [...NEEDED, "provider", "task"] as const)
      expect(f[key], `${key}: ${sampleSentence(l.words)}`).toBeDefined();
    expect(f.model).toBe(l.words.model);
  }
});

test("a sentence added for a missing part has a gap, and filling the gap lights that part", () => {
  const filled: Record<string, string> = {
    model: "GPT-6 Luna",
    requests: "20,000",
    provider: "Google",
    task: "support chat",
    input: "1,500",
    output: "300",
    quality: "good enough",
  };
  for (const key of SPOT_KEYS) {
    const sentence = PROMPT_WORDS.parts[key].add;
    if (!sentence.includes(BLANK)) {
      expect(found(sentence)[key], sentence).toBeDefined();
      continue;
    }
    expect(found(sentence)[key], sentence).toBeUndefined();
    const text = sentence.replace(BLANK, filled[key]);
    expect(found(text)[key], text).toBeDefined();
  }
});

test("an assistant is what it is said to do; a bare one is a chat", () => {
  expect(found("a coding assistant").task).toBe("Code");
  expect(found("a docs Q&A bot").task).toBe("Q&A");
  expect(found("our writing assistant").task).toBe("Chat");
  expect(found("a support bot and a nightly tagger").task).toBe("Chat +1");
});
