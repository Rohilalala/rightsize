import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEMO_LINES, sampleSentence } from "@/app/demo";
import { PROMPT_WORDS } from "@/app/prompt";
import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { withName } from "./parts";
import {
  addSentence,
  BLANK,
  dropGaps,
  GAP_SENTENCES,
  NEEDED,
  SPOT_KEYS,
  type SpotKey,
  spot,
} from "./spot";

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
    expect(s.names, text).toHaveLength(1);
    expect(s.found.model, text).toBeUndefined();
    expect(s.unclear, text).toContain("model");
    expect(s.found.provider, text).toBeDefined();
  }
  expect(spot("a support bot", models).unclear).toEqual([]);
});

test("volumes are found; money, tokens, users and version numbers are not volumes", () => {
  const cases: [string, string | undefined][] = [
    ["about 40k chats a month", "40k a month"],
    ["3,000 API calls a day", "3,000 a day"],
    ["2 to 3 million calls a month", "3 million a month"],
    ["50 requests/min", undefined],
    ["50 requests a minute, 40k a month", "40k a month"],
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
    if (/spanish|hindi|users|shared-total|one-number|fake-system/.test(id))
      continue;
    const checks = s.expect.checks ?? [];
    const volume = checks.some((c) => typeof c.requestsPerMonth === "number");
    expect(found(s.description).requests !== undefined, id).toBe(volume);
    const stated = checks.find((c) => c.modelId)?.modelId;
    if (stated)
      expect(found(s.description).model?.replace(/ \+\d+$/, ""), id).toBe(
        models.find((m) => m.id === stated)?.name,
      );
    checked++;
  }
  expect(checked).toBeGreaterThan(8);
});

test("a rate per hour or less asks for a month's number", () => {
  for (const text of ["50 requests/min", "200 calls an hour", "3 a second"])
    expect(spot(`A bot, ${text}`, models).unclear, text).toContain("requests");
  expect(spot("A bot, 40k a month", models).unclear).not.toContain("requests");
});

test("the home page's own examples name everything needed", () => {
  for (const l of DEMO_LINES) {
    const f = found(sampleSentence(l.words));
    for (const key of [...NEEDED, "provider", "task"] as const)
      expect(f[key], `${key}: ${sampleSentence(l.words)}`).toBeDefined();
    expect(f.model).toBe(l.words.model);
  }
});

// What each answer in a menu must be read as, and nothing else but what comes
// with it (a model brings its provider).
const READ_AS: Partial<Record<SpotKey, string[]>> = {
  requests: ["1,000", "10,000", "100,000", "1,000,000"].map(
    (n) => `${n} a month`,
  ),
  task: ["Chat", "Classification", "Summarisation", "Code", "Q&A", "Agentic"],
  input: ["short", "medium", "long"],
  output: ["short", "medium", "long"],
  quality: ["Frontier", "Good enough", "Cheapest"],
  repeats: ["Yes", "No"],
  wait: ["Yes", "No"],
};

test("every answer in a menu lights its own part, with its own meaning, and no other", () => {
  for (const key of SPOT_KEYS) {
    const { options } = PROMPT_WORDS.parts[key];
    if (key === "model" || key === "provider") {
      expect(options).toEqual([]); // made from the price list, below
      continue;
    }
    expect(options.map((o) => found(o.add)[key])).toEqual(READ_AS[key]);
    for (const o of options) {
      const s = spot(o.add, models);
      const lit = SPOT_KEYS.filter((k) => s.found[k]);
      expect(lit, o.add).toEqual([key]);
      expect(s.unclear, o.add).toEqual([]);
    }
  }
  for (const m of models) {
    const f = found(PROMPT_WORDS.modelIs.replace(BLANK, m.name));
    expect(f.model).toBe(m.name);
    expect(m.providerLabel).toContain(f.provider);
    const name = m.providerLabel.match(/\((.*)\)/)?.[1] ?? m.providerLabel;
    const p = found(PROMPT_WORDS.providerIs.replace(BLANK, name));
    expect(m.providerLabel, name).toContain(p.provider);
  }
});

test("a sentence with a gap lights its part only once the gap is filled", () => {
  for (const key of ["requests", "input", "output"] as const) {
    const gap = PROMPT_WORDS.parts[key].gap ?? "";
    expect(gap).toContain(BLANK);
    expect(found(gap)[key], gap).toBeUndefined();
    expect(found(gap.replace(BLANK, "1,500"))[key]).toMatch(/^1,500 /);
  }
});

test("low, medium and high are effort levels, not a quality requirement: the part asks which one", () => {
  for (const text of [
    "GPT-6.2 Sol at medium",
    "we use high effort",
    "medium quality is fine",
    "quality: high",
    "reasoning set to low",
  ]) {
    const s = spot(text, models);
    expect(s.found.quality, text).toBeUndefined();
    expect(s.unclear, text).toContain("quality");
  }
  for (const text of [
    "we run at high volume",
    "a support bot",
    "it must stay frontier",
    "good enough, at medium effort",
  ])
    expect(spot(text, models).unclear, text).not.toContain("quality");
});

test("an assistant is what it is said to do; a bare one is a chat", () => {
  expect(found("a coding assistant").task).toBe("Code");
  expect(found("a docs Q&A bot").task).toBe("Q&A");
  expect(found("our writing assistant").task).toBe("Chat");
  expect(found("a support bot and a nightly tagger").task).toBe("Chat +1");
});

test("a rambling, dictated description is read for what it says", () => {
  const s = spot(
    "At our company, we use multiple models: GPT 5.5, GPT 6.2, GPT 6.3, Astra, and Sol. We do about 5,000 requests a month. The provider is, of course, OpenAI. The task is usually debugging. Prompt size is about 5,000 tokens. Answer size is about 12,000 tokens. Quality is usually set to max, and repeated prompts are not all that much. The work can wait overnight.",
    models,
  );
  expect(s.found).toMatchObject({
    requests: "5,000 a month",
    provider: "OpenAI",
    task: "Code",
    input: "5,000 tokens",
    output: "12,000 tokens",
    repeats: "Little",
    wait: "Yes",
  });
  expect(s.found.model).toBe("GPT-5.5 +1");
  // "Set to max" is a setting, not a requirement.
  expect(s.found.quality).toBeUndefined();
  expect(s.unclear).toEqual(["quality"]);
  // Not enough to say which. "GPT 6.3, Astra" is one model, dictated.
  expect(s.names.map((n) => n.said)).toEqual(["GPT 6.2", "Sol"]);
});

test("names to check: versions that are not one of ours, never the ones found", () => {
  const names = (text: string) => spot(text, models).names.map((n) => n.said);
  expect(names("GPT-6.3 Astra and Claude Opus 5.6")).toEqual([]);
  expect(names("Claude Opus 5 and Llama 3.1 70B")).toEqual(["Llama 3.1 70B"]);
});

test("unfilled gaps are dropped, the visitor's words never", () => {
  const { parts, modelIs, providerIs } = PROMPT_WORDS;
  for (const gap of [
    modelIs,
    providerIs,
    ...Object.values(parts).flatMap((p) => p.gap ?? []),
  ])
    expect(GAP_SENTENCES).toContain(gap);
  // No full stop before the gap: what comes first stays.
  expect(dropGaps("We use OpenAI The model is ___.")).toBe("We use OpenAI");
  expect(
    dropGaps("Bot. It is used for ___. It is used for ___. Runs nightly."),
  ).toBe("Bot. Runs nightly.");
  expect(dropGaps("My own ___ stays.")).toBe("My own ___ stays.");
  expect(dropGaps("A. The model is ___.", "The model is ___.")).toBe(
    "A. The model is ___.",
  );
});

test("a sentence is added after a closed one", () => {
  expect(addSentence("", "It can wait.")).toBe("It can wait.");
  expect(addSentence("a support bot ", "It can wait.")).toBe(
    "a support bot. It can wait.",
  );
  expect(addSentence("A bot.", "It can wait.")).toBe("A bot. It can wait.");
});

// A pasted table is mostly blank space; the patterns once took seconds on it.
test.each([
  "5",
  "prompts",
  "tokens",
])("%s followed by a long run of blank space is read at once", (word) => {
  for (const gap of [" ", "\t", "\n "]) {
    const text = `${word}${gap.repeat(20_000)}x`;
    const start = performance.now();
    spot(text, models);
    expect(performance.now() - start, JSON.stringify(gap)).toBeLessThan(100);
  }
});

test("runs of blank space do not change what is found", () => {
  expect(
    found(
      "1,500   tokens\tin and\n\n\n400 tokens out,  100,000 \t requests a month",
    ),
  ).toMatchObject({
    input: "1,500 tokens",
    output: "400 tokens",
    requests: "100,000 a month",
  });
});

test("an answer added after a full-length description is still read", () => {
  const long = `${"word ".repeat(399)}words. The model is GPT-6.3 Astra.`;
  expect(long.length).toBeGreaterThan(2000);
  expect(found(long).model).toBe("GPT-6.3 Astra");
});

// The chat replaces the name in the visitor's own text, so it must find it.
test("a name typed with a run of blank space can still be replaced", () => {
  const text = "We use GPT \t  6.2 for support.";
  const said = spot(text, models).names[0]?.said ?? "";
  expect(withName(text, said, "GPT-6.2 Sol")).toBe(
    "We use GPT-6.2 Sol for support.",
  );
});

test.each([
  " / ",
  "\t",
])("a header row's size word takes no number from the row below (%j)", (gap) => {
  const table = `${["Model", "Requests", "Input", "Output"].join(gap)}\n${["GPT-6.2 Sol", "40,000", "1,500", "400"].join(gap === "\t" ? gap : " ")}`;
  expect(found(table).output).toBeUndefined();
  expect(found(table).input).toBeUndefined();
});
