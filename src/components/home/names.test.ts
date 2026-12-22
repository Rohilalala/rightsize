import { expect, test } from "vitest";
import { modelChoices } from "@/components/form/draft";
import { retired } from "@/data/retired";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { readNames } from "./names";

const models = modelChoices(snapshot);
const read = (text: string) => {
  const { hits, unclear } = readNames(text, models, retired);
  return { hits: hits.map((m) => m.name), unclear };
};
const hits = (text: string) => read(text).hits;

test("every model is found by its name and its API ID, in any case and spacing, and as nothing else", () => {
  for (const m of models)
    for (const written of [
      m.name,
      m.name.toUpperCase(),
      m.name.toLowerCase().replaceAll("-", " "),
      m.name.replaceAll(" ", "-"),
      m.name.replaceAll(" ", ""),
      `${m.name}'s`,
    ]) {
      const r = read(`We use ${written}, 40k requests a month.`);
      expect(r.hits, written).toEqual([m.name]);
      expect(r.unclear, written).toEqual([]);
    }
  for (const m of models.filter((x) => /^(gpt|claude)-/.test(x.id)))
    expect(hits(`model=${m.id}`), m.id).toEqual([m.name]);
});

test("every pair of models named together is read as those two", () => {
  for (const a of models)
    for (const b of models) {
      if (a === b) continue;
      const text = `${a.name} and ${b.name}`;
      expect(hits(text).sort(), text).toEqual([a.name, b.name].sort());
    }
});

test("the ways people type and dictate names", () => {
  const cases: [string, string[]][] = [
    ["gpt 6.2 soul", ["GPT-6.2 Sol"]],
    ["GPT6.2Sol", ["GPT-6.2 Sol"]],
    ["6.1 sol", ["GPT-6.1 Sol"]],
    ["Sol 6.1", ["GPT-6.1 Sol"]],
    ["gpt 6 astro", ["GPT-6 Astra"]],
    ["GPT 6 point 2 Astra", ["GPT-6.2 Astra"]],
    ["gpt-5.6 lunar", ["GPT-5.6 Luna"]],
    ["ChatGPT 5.5", ["GPT-5.5"]],
    ["gtp 5.5 pro", ["GPT-5.5 Pro"]],
    ["GPT 5.4-mini", ["GPT-5.4 mini"]],
    ["gpt 4o mini", ["GPT-4o mini"]],
    ["opus 4.8", ["Claude Opus 4.8"]],
    ["4.8 opus", ["Claude Opus 4.8"]],
    ["claude 4.6 sonnet", ["Claude Sonnet 4.6"]],
    ["cloud opus 4.8", ["Claude Opus 4.8"]],
    ["claud sonet 4-5", ["Claude Sonnet 4.5"]],
    ["Claude Sonnnet 5.6", ["Claude Sonnet 5.6"]],
    ["haiku 4.5", ["Claude Haiku 4.5"]],
    ["opus 5", ["Claude Opus 5"]],
    ["opus 5.0", ["Claude Opus 5"]],
    ["gemini 4 carbon", ["Gemini Carbon"]],
    ["Gemeni 3.8 flash", ["Gemini 3.8 Flash"]],
    ["2.5 pro on gemini", ["Gemini 2.5 Pro"]],
    ["gemini 3.1 pro", ["Gemini 3.1 Pro Preview"]],
    ["gemini 2.5 flash lite", ["Gemini 2.5 Flash-Lite"]],
    ["mistral large 4", ["Mistral Large 4"]],
    ["deepseek v4 pro", ["DeepSeek-V4-Pro"]],
    ["deep-seek v4.1 flash", ["DeepSeek-V4.1-Flash"]],
    ["kimi k3.1 pro", ["Kimi K3.1 Pro"]],
    ["glm 5.3 flash", ["GLM-5.3 Flash"]],
    ["qwen 3.5 9b", ["Qwen3.5 9B"]],
    ["claude-opus-4-20250514", ["Claude Opus 4"]],
    [
      "Opus 5.5, Sonnet 5.6 and Haiku 5.5",
      ["Claude Opus 5.5", "Claude Sonnet 5.6", "Claude Haiku 5.5"],
    ],
    ["6 Sol, 6.1 Sol", ["GPT-6 Sol", "GPT-6.1 Sol"]],
  ];
  for (const [text, want] of cases) {
    const r = read(text);
    expect(r.hits, text).toEqual(want);
    expect(r.unclear, text).toEqual([]);
  }
});

test("a name that could be several models is asked about, with those models", () => {
  const one = (text: string) => read(text).unclear[0];
  expect(one("we use GPT 6.2")).toEqual({
    said: "GPT 6.2",
    options: ["GPT-6.2 Sol", "GPT-6.2 Astra"],
  });
  expect(one("running on Opus")?.options).toEqual([
    "Claude Opus 5.6",
    "Claude Opus 5.5",
    "Claude Opus 5",
    "Claude Opus 4.8",
    "Claude Opus 4.7",
    "Claude Opus 4.6",
    "Claude Opus 4.5",
    "Claude Opus 4.1",
    "Claude Opus 4",
  ]);
  expect(one("Claude 5.6")?.options).toEqual([
    "Claude Opus 5.6",
    "Claude Sonnet 5.6",
  ]);
  expect(one("we use Claude for support")?.said).toBe("Claude");
  expect(one("GPT-4-class models")?.said).toBe("GPT-4");
  for (const text of ["we use GPT 6.2", "running on Opus", "Claude 5.6"])
    expect(hits(text), text).toEqual([]);
});

test("a model that was shut down says when, and what the provider suggests", () => {
  for (const [text, name] of [
    ["GPT-5 mini", "GPT-5 mini"],
    ["gpt 5", "GPT-5"],
    ["o3", "o3"],
    ["o4-mini", "o4-mini"],
    ["gpt-3.5-turbo", "GPT-3.5 Turbo"],
    ["Claude 3.5 Sonnet", "Claude 3.5 Sonnet"],
    ["sonnet 3.7", "Claude 3.7 Sonnet"],
    ["gemini 2.0 flash", "Gemini 2.0 Flash"],
  ] as const) {
    const r = read(`We run ${text} in production.`);
    expect(r.hits, text).toEqual([]);
    expect(r.unclear[0]?.gone?.name, text).toBe(name);
  }
  // What is suggested can be priced.
  for (const g of retired)
    expect(models.map((m) => m.name)).toContain(g.instead);
});

test("a dictated list, slips and all", () => {
  const r = read(
    "At our company, we use multiple models: GPT 5.5, GPT 6.2, GPT 6.3, Astra, and Soul. We do about 5,000 requests a month.",
  );
  expect(r.hits).toEqual(["GPT-5.5", "GPT-6.3 Astra"]);
  expect(r.unclear.map((u) => u.said)).toEqual(["GPT 6.2", "Soul"]);
  expect(r.unclear[0]?.options).toEqual(["GPT-6.2 Sol", "GPT-6.2 Astra"]);
});

test("ordinary text names no model", () => {
  for (const text of [
    "a support bot, 40k chats a month, 1,500 tokens in and 400 out",
    "we moved to the cloud in version 4.8 of our app",
    "the soul of the product",
    "an opus of 5 chapters",
    "it writes haiku for fun",
    "a table of 5.2 million rows",
    "flash sale emails, 3.8 stars",
    "pro plan users, 5.5 a day",
  ]) {
    const r = read(text);
    expect(r.hits, text).toEqual([]);
    expect(r.unclear, text).toEqual([]);
  }
});

test("names are blanked out of the rest, so a version is never a volume", () => {
  const text = "Opus 4.8 every day, 200 requests a day";
  const { rest } = readNames(text, models, retired);
  expect(rest).toHaveLength(text.length);
  expect(rest).not.toContain("4.8");
  expect(rest).toContain("200 requests a day");
});

test("models we have no price for are named back, not ignored", () => {
  for (const [text, said] of [
    ["Llama 3.1 70B for support", "Llama 3.1 70B"],
    ["we use Grok 4", "Grok 4"],
    ["a bot on mixtral 8x7b", "mixtral 8x7b"],
    ["Command R+ for RAG", "Command R+"],
    ["Amazon Nova Pro", "Nova Pro"],
    ["phi-4 on our side", "phi-4"],
  ] as const) {
    const r = read(text);
    expect(r.hits, text).toEqual([]);
    expect(r.unclear[0], text).toEqual({ said, options: [] });
  }
  // The maker is ours, the version is not.
  expect(read("qwen 2.5 72b").unclear[0]?.options).toContain("Qwen3.5 9B");
  for (const text of [
    "step 2 is a review",
    "a command run by staff",
    "a command to retry",
    "a supernova of requests",
  ])
    expect(read(text).unclear, text).toEqual([]);
});

// These patterns run on the server too (intake/grounding.ts). Before their
// number groups needed a separator, 40 digits after "llama" took hours: here
// that fails as a timeout.
test("hostile text is read at once", () => {
  const long = (unit: string) => unit.repeat(2000).slice(0, 1990);
  for (const text of [
    `llama ${"1".repeat(60)}é`,
    `nova ${"1".repeat(60)}é`,
    ...["1", "1.", "1 ", "a1", "- ", "(", "_", "claude-", "gpt 4 "].flatMap(
      (unit) => [`llama ${long(unit)}é`, `claude opus ${long(unit)}é`],
    ),
  ])
    expect(read(text).hits.length).toBeLessThan(3);
});
