// What a description already says, spotted in the browser as it is typed: plain
// patterns, no AI and no request. A guide for the writer only: the AI helper
// reads the text itself afterwards and nothing found here is sent or used.
// A leaf (types only), so it costs the page almost nothing.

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
  // A model family without a version we price ("GPT-4-class", "Llama").
  vagueModel: boolean;
}

export interface SpotModel {
  name: string;
  providerLabel: string;
}

// The gap left in a sentence added for the writer to fill in.
export const BLANK = "___";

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
    /\btogether\s?ai\b|\bon together\b|\bopen[- ]weight|\bllama\b|\bqwen|\bmuse\b/iu,
    "Open-weight",
  ],
];
const FAMILY =
  /\b(gpt|claude|gemini|mi(?:ni)?stral|deep\s?seek|llama|qwen|muse)(?![a-z])/iu;

const TASKS: [RegExp, string][] = [
  [/\bchat|\bsupport (bot|agent)|\bhelp\s?desk\b/iu, "Chat"],
  [/\bsummar|\bdigests?\b|\brecaps?\b/iu, "Summarisation"],
  [
    /\bclassif|\btag(s|ging|ged|ger)?\b|\blabel|\btriag|\bextract|\bcategori|\bmoderat|\bsentiment\b/iu,
    "Classification",
  ],
  [/\bcod(e|es|ing|ebase)\b|\bpull requests?\b|\bprs?\b|\brefactor/iu, "Code"],
  [
    /\brag\b|\bq\s?&\s?a\b|\bqa\b|\bknowledge base\b|\banswers? questions\b|\bdocs? (bot|search|assistant)\b/iu,
    "Q&A",
  ],
  [/\bagentic\b|\bmulti[- ]step\b|\b(ai )?agents\b/iu, "Agentic"],
];
const QUALITY: [RegExp, string][] = [
  [
    /\bfrontier\b|\btop[- ](quality|rated|tier|notch)\b|\b(best|highest) (possible )?(model|quality)\b|\bmust be (accurate|right|correct)\b/iu,
    "Top",
  ],
  [/\bcheap(est|er)?\b|\blowest cost\b/iu, "Cheapest"],
  [
    /\bgood[- ]enough\b|\bdecent\b|\b(reasonable|medium|average) quality\b/iu,
    "Good enough",
  ],
];
const REPEATS =
  /\bsystem prompt\b|\b(same|shared) (system |long )?(prompt|context|instructions?|prefix|preamble)\b|\brepeat(s|ed|ing)?\b/iu;
const WAIT =
  /\bovernight\b|\bnightly\b|\bevery night\b|\bbatch(es|ed)?\b|\b(can|could) wait\b|\bnot urgent\b|\bno rush\b|\bwithin (a day|24 ?h)/iu;
const LIVE = /\breal[- ]?time\b|\blive\b|\binstant(ly)?\b|\bright away\b/iu;

const SIZE = "(very long|long|short|medium|large|big|huge|small|tiny)";
const INPUT_WORDS = String.raw`(?:inputs?|prompts?|contexts?)`;
const OUTPUT_WORDS = String.raw`(?:outputs?|responses?|repl(?:y|ies)|answers?|completions?|summar(?:y|ies))`;

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A model's name however it is spaced or cased ("gpt 6.3 astra"), never as
// part of a longer one ("GPT-4o" in "GPT-4o mini").
const nameRe = (name: string) =>
  re(
    String.raw`(?<![\p{L}\d])${name
      .split(/[\s-]+/)
      .map(literal)
      .join(String.raw`[\s-]*`)}(?![\p{L}\d])`,
  );

function models(text: string, all: SpotModel[]) {
  const hits: SpotModel[] = [];
  let rest = text;
  const take = (pattern: RegExp, model: SpotModel) => {
    const next = rest.replace(pattern, " ");
    if (next === rest) return;
    rest = next;
    if (!hits.includes(model)) hits.push(model);
  };
  const longestFirst = [...all].sort((a, b) => b.name.length - a.name.length);
  for (const m of longestFirst) take(nameRe(m.name), m);
  // Without its first word where that is still one model: "Sonnet 5.5".
  for (const m of longestFirst) {
    const short = m.name.split(" ").slice(1).join(" ");
    if (
      short.length >= 4 &&
      /[a-z]{3}/i.test(short) &&
      all.filter((o) => o.name.endsWith(short)).length === 1
    )
      take(nameRe(short), m);
  }
  return { hits, rest };
}

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const more = (n: number) => (n > 1 ? ` +${n - 1}` : "");

// "40k a month", "200k every night", "nightly … 200k". Amounts of money,
// tokens and people are not requests.
function requests(text: string): string | undefined {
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
  return found[0] && `${found[0]}${more(found.length)}`;
}
const unit = (u: string | undefined) =>
  u === undefined
    ? ""
    : u.length <= 2
      ? u.toLowerCase()
      : ` ${u.toLowerCase()}`;

// "1,500 tokens in", "6k-token prompts", "prompts are about 12,000 tokens",
// "long prompts".
function size(text: string, words: string, side: "in" | "out") {
  const end = String.raw`(?=\s*(?:[,/;&+.)]|and\b|\d|$))`;
  const patterns = [
    String.raw`${NUM}\s*-?\s*(tokens?|words?)?\s*(?:of |per )?(?:${words}\b|${side}(?:put)?${end})`,
    String.raw`\b${words}\b[^.;\n\d]{0,40}?${NUM}\s*-?\s*(tokens?|words?)`,
    String.raw`\b${words}\b\s*(?:tokens?)?\s*(?:is|are|of|:|=|~|about|around|averages?)?\s*(?:about |around |~)?${NUM}(?!\s*(?:requests?|calls?|chats?|a |per ))(tokens?|words?)?`,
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

const first = (text: string, list: [RegExp, string][]) =>
  list
    .map(([r, label]) => ({ at: text.search(r), label }))
    .filter((h) => h.at >= 0)
    .sort((a, b) => a.at - b.at);

export function spot(text: string, all: SpotModel[]): Spotted {
  const { hits, rest } = models(text, all);
  // Version numbers of models we do not price are not volumes either.
  const plain = rest
    .replaceAll(BLANK, " ")
    .replace(
      /\b(gpt|claude|gemini|llama|qwen|mi(?:ni)?stral)[\s-]*(?:[a-z]+[\s-]*)?\d+(?:\.\d+)*[a-z]*(?:\s*\d+b)?/giu,
      "$1 ",
    );
  const providers = [
    ...new Set([
      ...hits.map((m) => m.providerLabel.replace(/ \(.*/, "")),
      ...first(plain, PROVIDERS).map((h) => h.label),
    ]),
  ];
  const named = first(plain, TASKS);
  // A bare "bot" or "assistant" is a chat only if nothing says what it does.
  const tasks =
    named.length > 0
      ? named
      : first(plain, [[/\bassistant\b|\bbots?\b/iu, "Chat"]]);
  const quality = first(plain, QUALITY)[0]?.label;
  const found: Spotted["found"] = {
    model: hits[0] && `${hits[0].name}${more(hits.length)}`,
    requests: requests(plain),
    provider: providers[0] && `${providers[0]}${more(providers.length)}`,
    task: tasks[0] && `${tasks[0].label}${more(tasks.length)}`,
    input: size(plain, INPUT_WORDS, "in"),
    output: size(plain, OUTPUT_WORDS, "out"),
    quality,
    repeats: REPEATS.test(plain) ? "Yes" : undefined,
    wait: WAIT.test(plain) ? "Yes" : LIVE.test(plain) ? "No" : undefined,
  };
  return { found, vagueModel: hits.length === 0 && FAMILY.test(plain) };
}
