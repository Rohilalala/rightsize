import type { PartOption, PROMPT_WORDS } from "@/app/prompt";
import type { TOKEN_DEFAULTS } from "@/data/defaults";
import type { TaskType } from "@/schema/workload";
import { readNames, type UnclearName } from "./names";
import {
  addSentence,
  BLANK,
  dropGaps,
  NEEDED,
  SPOT_KEYS,
  type SpotKey,
  type SpotModel,
  spot,
} from "./spot";

// The answers each part of a description can take, how a typed reply becomes
// one of them, and what still has to be asked. Pure; the prompt box and its
// follow-up questions share it.

export interface PartsContext {
  words: typeof PROMPT_WORDS;
  models: SpotModel[];
  sizes: typeof TOKEN_DEFAULTS;
}

const say = (template: string, value: string) => template.replace(BLANK, value);

// The answers a part offers for this text. Models: the named provider's
// only, if one is named.
export function optionsFor(
  key: SpotKey,
  text: string,
  { words: w, models, sizes }: PartsContext,
): PartOption[] {
  const { options } = w.parts[key];
  const { found, task } = spot(text, models);
  if (key === "model") {
    const by = found.provider?.replace(/ \+.*/, "");
    const own = models.filter(
      (m) => by === undefined || m.providerLabel.startsWith(by),
    );
    return (own.length > 0 ? own : models).map((m) => ({
      label: m.name,
      add: say(w.modelIs, m.name),
    }));
  }
  if (key === "provider")
    return [...new Set(models.map((m) => m.providerLabel))].map((name) => ({
      label: name,
      add: say(w.providerIs, name.match(/\((.*)\)/)?.[1] ?? name),
    }));
  if (key === "input" || key === "output") {
    const n = sizes[task][key];
    return options.map((o, i) => ({
      ...o,
      hint: say(
        w.tokens,
        [n.short, n.medium, n.long][i].toLocaleString("en-US"),
      ),
    }));
  }
  return options;
}

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The sentence already written for a part, if the text holds one: a new
// answer replaces it. The visitor's own words are never touched.
export function written(
  key: SpotKey,
  text: string,
  ctx: PartsContext,
): string | undefined {
  const { words: w } = ctx;
  // "The model is GPT-6.2 Sol.": up to the full stop that ends it.
  const named = { model: w.modelIs, provider: w.providerIs, requests: "" };
  const lead = key in named ? named[key as keyof typeof named] : "";
  if (lead) {
    const [before] = lead.split(BLANK);
    return text.match(
      new RegExp(`${literal(before)}[^\\n]{1,60}?\\.(?=\\s|$)`),
    )?.[0];
  }
  const known = optionsFor(key, text, ctx).map((o) => o.add);
  const gap = w.parts[key].gap
    ?.split(BLANK)
    .map(literal)
    .join(String.raw`(?:___|[\d.,]+\s?[a-z]*)`);
  return (
    known.find((sentence) => text.includes(sentence)) ??
    (gap ? text.match(new RegExp(gap))?.[0] : undefined)
  );
}

// The text with this part's sentence written once. `""` takes it out.
export function withAnswer(
  key: SpotKey,
  sentence: string,
  text: string,
  ctx: PartsContext,
): string {
  const old = written(key, text, ctx);
  return old
    ? dropGaps(text.replace(old, sentence), sentence)
    : addSentence(dropGaps(text), sentence);
}

const TASK_ORDER: TaskType[] = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
];
// Answers that say the task only as a reply to "What does it mostly do?":
// too common to spot in a description. In TASK_ORDER's order.
const TASK_REPLIES = [
  /^(?:(?:customer )?(?:support|service)|help ?desk|assistant|chat ?bot|bot|conversations?)$/,
  /^(?:tagging|sorting|labell?ing|classification|extraction|moderation|triage)$/,
  /^(?:summar(?:y|ies)|summari[sz](?:ing|ation))$/,
  /^(?:code|coding)$/,
  /^(?:(?:document |doc )?search|retrieval)$/,
  /^(?:agents?|automation|workflows?|tool use)$/,
];
const NUMBER =
  /^(?:about|around|roughly|approx\.?|approximately|maybe|say|~|it'?s|its)?\s*(\d[\d,.]*\d|\d)\s*(k|m|thousand|million)?\s*(?:requests?|calls?|messages?|chats?|tokens?)?(?:\s*(?:a|per)\s+(?:month|request))?[.!]?$/i;
const number = (reply: string) => {
  const m = NUMBER.exec(reply);
  return m && `${m[1]}${m[2] ? (m[2].length > 1 ? " " : "") + m[2] : ""}`;
};

// "not the cheapest", "not long": the words name the answer the writer is
// ruling out. Only a yes/no question can read a no.
const NEGATED = /\b(?:not|no|never|without|nothing|isnt)\b|n['’]t\b/i;

// A typed reply, read as an answer to one question and nothing else: it
// becomes one of the part's own sentences (at most with a number or a model
// name of ours in it), or null when it is not an answer. The reply itself is
// never passed on, so nothing typed here can steer the AI helper or ask it
// for something else.
export function readReply(
  key: SpotKey,
  typed: string,
  text: string,
  ctx: PartsContext,
): string | null {
  const { words: w, models } = ctx;
  const reply = typed.trim().slice(0, 300);
  if (reply === "") return null;
  const options = optionsFor(key, text, ctx);
  const same = options.find(
    (o) => o.label.toLowerCase() === reply.toLowerCase(),
  );
  if (same) return same.add;
  if (key !== "repeats" && key !== "wait" && NEGATED.test(reply)) return null;
  const s = spot(reply, models);
  const { gap } = w.parts[key];

  switch (key) {
    case "model": {
      const name = s.found.model?.replace(/ \+\d+$/, "");
      if (name) return say(w.modelIs, name);
      // "Opus", "GPT 6.2": kept as said, and asked about next. A family word
      // alone is a model name only after "model is" (names.ts).
      const words = reply.split(/\s+/);
      const part = [
        ...s.names,
        ...(words.length > 3 ? [] : words).flatMap(
          (word) => spot(`model is ${word}`, models).names,
        ),
      ].find((n) => !n.gone && n.options.length > 0);
      return part ? say(w.modelIs, part.said.replace(/[.!,]+$/, "")) : null;
    }
    case "provider": {
      const by = s.found.provider?.replace(/ \+\d+$/, "");
      return by
        ? (options.find((o) => o.label.startsWith(by))?.add ?? null)
        : null;
    }
    case "requests": {
      const n = number(reply);
      if (n && gap) return say(gap, n);
      // "3,000 calls a day": the period is kept as said.
      const m = s.found.requests
        ?.replace(/ \+\d+$/, "")
        .match(/^([\d.,]+(?: ?[a-z]+)?) ((?:a|every) \w+|\w+ly)$/);
      return m ? `It handles ${m[1]} requests ${m[2]}.` : null;
    }
    case "input":
    case "output": {
      const n = number(reply);
      if (n && gap) return say(gap, n);
      const size = [
        /\b(short|small|brief|tiny|one[- ]line)\b/i,
        /\b(medium|average|normal|moderate)\b/i,
        /\b(long|large|big|huge|detailed)\b/i,
      ].findIndex((r) => r.test(reply));
      return size === -1 ? null : options[size].add;
    }
    case "task": {
      if (s.found.task) return options[TASK_ORDER.indexOf(s.task)].add;
      const word = reply
        .replace(/^(?:(?:mostly|mainly|just|for|an?|it'?s) )+|[.!]+$/gi, "")
        .toLowerCase();
      const at = TASK_REPLIES.findIndex((r) => r.test(word));
      return at === -1 ? null : options[at].add;
    }
    case "quality": {
      if (s.unclear.includes("quality")) return null;
      const at = s.found.quality
        ? ["Frontier", "Good enough", "Cheapest"].indexOf(s.found.quality)
        : /^(the )?(very )?best\b/i.test(reply)
          ? 0
          : -1;
      return at === -1 ? null : options[at].add;
    }
    case "repeats":
    case "wait": {
      const yes = /^(yes|yeah|yep|yup|y|sure|mostly|usually)\b/i.test(reply);
      const no = /^(no|nope|nah|n|never|not)\b/i.test(reply);
      const is = s.found[key];
      if (yes || (!no && is === "Yes")) return options[0].add;
      return no || is ? options[1].add : null;
    }
  }
}

// One thing to clear up: a model name that could be several, a part of the
// description, or how several models share one number of requests.
export type Ask =
  | { kind: "name"; id: string; name: UnclearName }
  | { kind: "part"; id: string; key: SpotKey }
  | { kind: "split"; id: string; models: string[] };

const SHARED =
  /\b(split|evenly|equally|each of|each one|respectively|per model|every model|half)\b|\d\s*%/iu;

// What is left to ask, most important first: which models exactly, then what
// nothing can stand in for, then what was said in a way we cannot use, then
// the rest. The provider comes with the model. Worked out from the text each
// time, so an answer can raise or settle another question.
export function toAsk(text: string, models: SpotModel[]): Ask[] {
  const { found, unclear, names, all } = spot(text, models);
  const open = SPOT_KEYS.filter(
    (k) =>
      !found[k] && k !== "provider" && !(k === "model" && names.length > 0),
  );
  const weight = (k: SpotKey) =>
    NEEDED.includes(k) ? 0 : unclear.includes(k) ? 1 : 2;
  const parts = open
    .toSorted((a, b) => weight(a) - weight(b))
    .map((key): Ask => ({ kind: "part", id: key, key }));
  const needed = parts.filter((a) => a.kind === "part" && weight(a.key) === 0);
  const one = found.requests !== undefined && !/\+\d+$/.test(found.requests);
  const several = found.task?.includes("+") ?? false;
  return [
    ...names.map(
      (name): Ask => ({ kind: "name", id: `name:${name.said}`, name }),
    ),
    ...needed,
    ...(all.length > 1 && one && !several && !SHARED.test(text)
      ? [{ kind: "split", id: "split", models: all } as const]
      : []),
    ...parts.filter((a) => !needed.includes(a)),
  ];
}

// A typed reply to "which one is it?": one of our models, or null.
export function readName(
  typed: string,
  name: UnclearName,
  models: SpotModel[],
): string | null {
  const reply = typed.trim().slice(0, 300);
  if (reply === "" || NEGATED.test(reply)) return null;
  // With the maker in front, so "soul" is read as it is beside "GPT".
  const maker = name.options.some((o) => o.startsWith("GPT")) ? "GPT" : "model";
  const { hits, unclear } = readNames(`${maker} ${reply}`, models);
  const [hit] = hits;
  if (hit) return hit.name;
  // "Sol" to "GPT 6.2", or "6.2" to "Sol": the one both allow.
  const words = [
    ...reply.toLowerCase().matchAll(/\d+(?:\.\d+)?|\p{L}{2,}/gu),
  ].map((m) => m[0]);
  const both = name.options.filter(
    (o) =>
      unclear.some((u) => u.said !== maker && u.options.includes(o)) ||
      words.some((w) =>
        o
          .toLowerCase()
          .split(/[\s-]+/)
          .includes(w),
      ),
  );
  return both.length === 1 ? (both[0] ?? null) : null;
}

// Puts the model's full name where the unclear one was written.
export const withName = (text: string, said: string, name: string): string =>
  text.replaceAll(
    new RegExp(`(?<![\\p{L}\\d])${literal(said)}(?![\\p{L}\\d]|\\.\\d)`, "gu"),
    name,
  );

// The answer about shared requests, with the models counted and listed, so the
// AI helper has none to work out: "… these 3 models: A, B and C."
export const splitAnswer = (add: string, names: string[]): string =>
  say(
    add,
    `${names.length} models: ${names.slice(0, -1).join(", ")} and ${names.at(-1)}.`,
  );

// A reply to the question about shared requests.
export function readSplit(typed: string, { words: w }: PartsContext) {
  if (NEGATED.test(typed)) return null;
  const [even, each] = w.splitOptions;
  if (/\beven|\bequal|\bsplit|\btotal\b|\bshare/i.test(typed)) return even;
  return /\beach\b|\bper model\b|\bevery\b|\ball of them\b/i.test(typed)
    ? each
    : null;
}
