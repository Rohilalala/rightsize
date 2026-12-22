// What a description already says, spotted in the browser as it is typed: plain
// patterns, no AI and no request. A guide for the writer only: the AI helper
// reads the text itself afterwards and nothing found here is sent or used.
// Its imports are leaves, so it costs the page little.
import { retired } from "@/data/retired";
import { MAX_DESCRIPTION } from "@/intake/shared";
import { vagueQuality } from "@/schema/quality";
import type { TaskType } from "@/schema/workload";
import { readNames, type UnclearName } from "./names";

export const SPOT_KEYS = [
  "model",
  "requests",
  "provider",
  "task",
  "input",
  "output",
  "quality",
  "repeats",
  "wait",
] as const;
export type SpotKey = (typeof SPOT_KEYS)[number];
// The two nothing can stand in for; the form has a default for the rest.
export const NEEDED: SpotKey[] = ["model", "requests"];

export interface Spotted {
  // The words found, close to how they were written.
  found: Partial<Record<SpotKey, string>>;
  // Mentioned, but not in a way we can use: a model family without a version
  // we price ("GPT-4-class"), a quality given as an effort level ("medium").
  unclear: SpotKey[];
  // Model names that could be more than one of ours, or none.
  names: UnclearName[];
  all: string[]; // every model named clearly
  task: TaskType; // for the size of a "long" prompt; chat when none is found
}

export interface SpotModel {
  name: string;
  providerLabel: string;
  legacy: boolean;
  price?: [number, number]; // USD per 1M tokens, input and output
}

// The gap left in a sentence added for the writer to fill in.
export const BLANK = "___";

// Every sentence the box can write with a gap (app/prompt.ts; spot.test.ts
// checks the list), and two an earlier version wrote.
export const GAP_SENTENCES = [
  "The model is ___.",
  "The provider is ___.",
  "It handles ___ requests a month.",
  "The average prompt is ___ tokens.",
  "The average answer is ___ tokens.",
  "It is used for ___.",
  "The quality needed is ___.",
];

// Drops those whose gap was never filled in: they say nothing. Only these
// exact sentences, never the visitor's own words. `keep` stays.
export function dropGaps(text: string, keep?: string): string {
  let out = text;
  for (const s of GAP_SENTENCES)
    if (s !== keep) out = out.replaceAll(` ${s}`, "").replaceAll(s, "");
  return out.replace(/ {2,}/g, " ").trimStart();
}

// Adds a sentence after the text, closing the last one first.
export function addSentence(text: string, sentence: string): string {
  const before = text.trimEnd();
  if (before === "") return sentence;
  return `${before}${/[.!?:;,…。]$/u.test(before) ? "" : "."} ${sentence}`;
}

const NUM = String.raw`(\d[\d,.]*\d|\d)(?:\s*(k|m|mn|bn|thousand|million|billion|lakhs?|crores?)\b)?`;
const PERIOD = "month|mo|day|week|hour|hr|minute|min|second|sec|night|year|yr";
const re = (s: string) => new RegExp(s, "giu");

const PROVIDERS: [RegExp, string][] = [
  [/\bopen\s?ai\b|\bgpt\b|\bchatgpt\b/iu, "OpenAI"],
  [/\banthropic\b|\bclaude\b/iu, "Anthropic"],
  [/\bgoogle\b|\bgemini\b|\bvertex\b/iu, "Google"],
  [/\bmi(ni)?stral\b/iu, "Mistral"],
  [/\bdeep\s?seek\b/iu, "DeepSeek"],
  [
    /\btogether\s?ai\b|\b(?:on|via|is) together\b|\bopen[- ]weight|\bllama\b|\bqwen|\bmuse\b/iu,
    "Open-weight",
  ],
];
const TASKS: [RegExp, string, TaskType][] = [
  [/\bchat|\bsupport (bot|agent)|\bhelp\s?desk\b/iu, "Chat", "chat"],
  [/\bsummar|\bdigests?\b|\brecaps?\b/iu, "Summarisation", "summarisation"],
  [
    /\bclassif|\btag(s|ging|ged|ger)?\b|\blabel|\btriag|\bextract|\bcategori|\bmoderat|\bsentiment\b/iu,
    "Classification",
    "classification",
  ],
  [
    /\bcod(e|es|ing|ebase)\b|\bdebug|\bprogramming\b|\bbug ?fix|\bpull requests?\b|\bprs?\b|\brefactor/iu,
    "Code",
    "code",
  ],
  [
    /\brag\b|\bq\s?&\s?a\b|\bqa\b|\bknowledge base\b|\banswers? questions\b|\bdocs? (bot|search|assistant)\b/iu,
    "Q&A",
    "rag",
  ],
  [/\bagentic\b|\bmulti[- ]step\b|\b(ai )?agents\b/iu, "Agentic", "agentic"],
];
const QUALITY: [RegExp, string][] = [
  [
    /\bfrontier\b|\btop[- ](quality|rated|tier|notch)\b|\b(best|highest) (possible )?(model|quality)\b|\bmust be (accurate|right|correct)\b/iu,
    "Frontier",
  ],
  [/\bcheap(est|er)?\b|\blowest cost\b/iu, "Cheapest"],
  [
    /\bgood[- ]enough\b|\bstrong model\b|\b(decent|reasonable) (model|quality)\b/iu,
    "Good enough",
  ],
];
const REPEATS =
  /\bsystem prompt\b|\b(same|shared) (system |long )?(prompt|context|instructions?|prefix|preamble)\b|\brepeat(s|ed|ing)?\b/iu;
const NO_REPEATS =
  /\b(no|nothing|none|not)\b[^.;\n]{0,30}\brepeat|\b(each|every) (prompt|request) is different\b/iu;
// "Repeated prompts are not that much", "rarely repeats".
const FEW_REPEATS =
  /\brepeat\w*\b[^.;\n]{0,30}\b(not|rare|rarely|few|little|seldom)\b|\b(rarely|seldom|hardly)\b[^.;\n]{0,20}\brepeat/iu;
const WAIT =
  /\bovernight\b|\bnightly\b|\bevery night\b|\bbatch(es|ed)?\b|\b(can|could) wait\b|\bnot urgent\b|\bno rush\b|\bwithin (a day|24 ?h)/iu;
const LIVE =
  /\breal[- ]?time\b|\blive\b|\binstant(ly)?\b|\bright away\b|\bwaits? for (each|every|the|an) (answer|reply|response)\b/iu;

const SIZE = "(very long|long|short|medium|large|big|huge|small|tiny)";
const INPUT_WORDS = String.raw`(?:inputs?|prompts?|contexts?)`;
const OUTPUT_WORDS = String.raw`(?:outputs?|responses?|repl(?:y|ies)|answers?|completions?|summar(?:y|ies))`;

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const more = (n: number) => (n > 1 ? ` +${n - 1}` : "");

// "40k a month", "200k every night", "nightly … 200k". Amounts of money,
// tokens and people are not requests. A rate per hour or less says nothing
// about a month without the hours of use: `rate` is true if that is all there
// is.
function requests(text: string): { value?: string; rate: boolean } {
  const NOT = /token|word|character|page|users?\b|customers?\b|people/iu;
  const found: string[] = [];
  const after = re(
    String.raw`(?<![$€£₹\d.,\p{L}])${NUM}([^.;\n\d$€£₹]{0,60}?)(?:\b(?:an?|per|each|every|al|mein)\s+|/\s*)(${PERIOD})s?\b`,
  );
  for (const m of text.matchAll(after)) {
    if (NOT.test(m[3])) continue;
    const every = /every|each/i.test(m[0].slice(-14)) ? "every" : "a";
    found.push(`${m[1]}${unit(m[2])} ${every} ${m[4].toLowerCase()}`);
  }
  const adverb = re(
    String.raw`(?<![$€£₹\d.,\p{L}])${NUM}([^.;\n\d$€£₹]{0,40}?)\b(monthly|daily|weekly|hourly|nightly)\b`,
  );
  for (const m of text.matchAll(adverb))
    if (!NOT.test(m[3]))
      found.push(`${m[1]}${unit(m[2])} ${m[4].toLowerCase()}`);
  const before = re(
    String.raw`\b(nightly|daily|weekly|monthly|(?:every|each) (?:night|day|week|month))\b([^.;\n\d$€£₹]{0,80}?)(?<![$€£₹\p{L}])${NUM}(?!\s*-?\s*(?:tokens?|words?|users?))`,
  );
  for (const m of text.matchAll(before)) {
    const value = `${m[3]}${unit(m[4])}`;
    if (!found.some((f) => f.startsWith(value)))
      found.push(`${value} ${m[1].toLowerCase()}`);
  }
  const monthly = found.filter(
    (f) => !/ (?:h(?:ou)?r|min(?:ute)?|sec(?:ond)?|hourly)$/.test(f),
  );
  return {
    value: monthly[0] && `${monthly[0]}${more(monthly.length)}`,
    rate: found.length > 0 && monthly.length === 0,
  };
}
const unit = (u: string | undefined) =>
  u === undefined
    ? ""
    : u.length <= 2
      ? u.toLowerCase()
      : ` ${u.toLowerCase()}`;

// Between a size word and its number: never a line break, or a table's header
// row takes a number from the row below.
const GAP = String.raw`[ \t]*`;

// "1,500 tokens in", "6k-token prompts", "prompts are about 12,000 tokens",
// "long prompts".
function size(text: string, words: string, side: "in" | "out") {
  const end = String.raw`(?=\s*(?:[,/;&+.)]|and\b|\d|$))`;
  const patterns = [
    String.raw`${NUM}${GAP}-?${GAP}(tokens?|words?)?${GAP}(?:of |per )?(?:${words}\b|${side}(?:put)?${end})`,
    String.raw`\b${words}\b[^.;\n\d]{0,40}?${NUM}${GAP}-?${GAP}(tokens?|words?)`,
    String.raw`\b${words}\b${GAP}(?:tokens?)?${GAP}(?:is|are|of|:|=|~|about|around|averages?)?${GAP}(?:about |around |~)?${NUM}(?!\s*(?:requests?|calls?|chats?|a |per ))(tokens?|words?)?`,
  ];
  for (const p of patterns)
    for (const m of text.matchAll(re(p)))
      return `${m[1]}${unit(m[2])} ${/^w/i.test(m[3] ?? "") ? "words" : "tokens"}`;
  const adjective = re(
    String.raw`\b${SIZE}(?:[- ]length)?\s+(?:shared\s+|system\s+)*${words}\b`,
  ).exec(text);
  if (adjective) return tidy(adjective[1]).toLowerCase();
  return undefined;
}

const first = (text: string, list: [RegExp, string, TaskType?][]) =>
  list
    .map(([r, label, task]) => ({ at: text.search(r), label, task }))
    .filter((h) => h.at >= 0)
    .sort((a, b) => a.at - b.at);

// The box has no length limit while typing, and follow-up answers are added
// after the visitor's own words, so a little more than can be sent is read.
const MAX_READ = MAX_DESCRIPTION + 1000;

// Adjacent `\s*` in the patterns can split one run of blank space many ways,
// which takes seconds on a pasted table. Single newlines stay: patterns stop
// there.
const squeeze = (text: string) =>
  text
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n[ \n]*\n/g, "\n")
    .slice(0, MAX_READ);

// A name is handed back spelled as the visitor typed it, blank runs included:
// callers look for it in their own text (withName in parts.ts).
function asTyped(said: string, typed: string): string {
  const words = said
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const found = new RegExp(
    `(?<![\\p{L}\\d])${words.join("\\s+")}(?![\\p{L}\\d]|\\.\\d)`,
    "u",
  ).exec(typed);
  return found?.[0] ?? said;
}

export function spot(typed: string, all: SpotModel[]): Spotted {
  const text = squeeze(typed);
  const { hits, unclear: names, rest } = readNames(text, all, retired);
  const plain = rest.replaceAll(BLANK, " ");
  const providers = [
    ...new Set([
      ...hits.map((m) => m.providerLabel.replace(/ \(.*/, "")),
      ...first(text, PROVIDERS).map((h) => h.label),
    ]),
  ];
  const named = first(plain, TASKS);
  // A bare "bot" or "assistant" is a chat only if nothing says what it does.
  const tasks =
    named.length > 0
      ? named
      : first(plain, [[/\bassistant\b|\bbots?\b/iu, "Chat", "chat"]]);
  const quality = first(plain, QUALITY)[0]?.label;
  const volume = requests(plain);
  const found: Spotted["found"] = {
    model: hits[0] && `${hits[0].name}${more(hits.length)}`,
    requests: volume.value,
    provider: providers[0] && `${providers[0]}${more(providers.length)}`,
    task: tasks[0] && `${tasks[0].label}${more(tasks.length)}`,
    input: size(plain, INPUT_WORDS, "in"),
    output: size(plain, OUTPUT_WORDS, "out"),
    quality,
    repeats: NO_REPEATS.test(plain)
      ? "No"
      : FEW_REPEATS.test(plain)
        ? "Little"
        : REPEATS.test(plain)
          ? "Yes"
          : undefined,
    wait: WAIT.test(plain) ? "Yes" : LIVE.test(plain) ? "No" : undefined,
  };
  const unclear: SpotKey[] = [];
  if (!found.model && names.length > 0) unclear.push("model");
  if (volume.rate) unclear.push("requests");
  if (!quality && vagueQuality(plain)) unclear.push("quality");
  return {
    found,
    unclear,
    names: names.map((n) => ({ ...n, said: asTyped(n.said, typed) })),
    all: hits.map((m) => m.name),
    task: tasks[0]?.task ?? "chat",
  };
}
