import type { PartOption, PROMPT_WORDS } from "@/app/prompt";
import type { TOKEN_DEFAULTS } from "@/data/defaults";
import type { TaskType } from "@/schema/workload";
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
    return (own.length > 0 ? own : models)
      .toSorted((a, b) => Number(a.legacy) - Number(b.legacy))
      .map((m) => ({
        label: m.name,
        hint: m.legacy ? w.older : m.providerLabel,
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
  const { words: w, models } = ctx;
  const known = [
    ...optionsFor(key, text, ctx).map((o) => o.add),
    ...(key === "model" ? models.map((m) => say(w.modelIs, m.name)) : []),
  ];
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
const NUMBER =
  /^(?:about|around|roughly|approx\.?|approximately|maybe|say|~|it'?s|its)?\s*(\d[\d,.]*\d|\d)\s*(k|m|thousand|million)?\s*(?:requests?|calls?|messages?|chats?|tokens?)?(?:\s*(?:a|per)\s+(?:month|request))?[.!]?$/i;
const number = (reply: string) => {
  const m = NUMBER.exec(reply);
  return m && `${m[1]}${m[2] ? (m[2].length > 1 ? " " : "") + m[2] : ""}`;
};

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
  const s = spot(reply, models);
  const { gap } = w.parts[key];

  switch (key) {
    case "model": {
      const name = s.found.model?.replace(/ \+\d+$/, "");
      return name ? say(w.modelIs, name) : null;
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
      return s.found.task ? options[TASK_ORDER.indexOf(s.task)].add : null;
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

// What to ask after the visitor presses the button, most important first:
// what nothing can stand in for, then what was said in a way we cannot use,
// then the rest. The provider comes with the model.
export function toAsk(text: string, models: SpotModel[]): SpotKey[] {
  const { found, unclear } = spot(text, models);
  const open = SPOT_KEYS.filter((k) => !found[k] && k !== "provider");
  const weight = (k: SpotKey) =>
    NEEDED.includes(k) ? 0 : unclear.includes(k) ? 1 : 2;
  return open.toSorted((a, b) => weight(a) - weight(b));
}
