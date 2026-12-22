import type { RetiredModel } from "@/data/retired";

// Reads model names the way people type and dictate them: any capitals, any
// spacing or hyphens, the version before or after the family ("Sol 6.2",
// "4.8 opus"), without the brand, with the usual slips ("soul", "sonet",
// "cloud opus 4.8"). A name that could be more than one model is never
// guessed: it comes back with the models it could be, to be asked about.

export interface NamedModel {
  name: string;
  providerLabel: string;
}
export interface UnclearName {
  said: string; // as written
  options: string[]; // the models it could be, newest first
  gone?: RetiredModel; // it named a model that has been shut down
}
export interface Names<T> {
  hits: T[]; // in the order they are mentioned
  unclear: UnclearName[];
  rest: string; // the text with every name blanked out, same length
}

// ── Spelling ────────────────────────────────────────────────────────────

const SLIPS: Record<string, string> = {
  gtp: "gpt",
  chatgpt: "gpt",
  chatgtp: "gpt",
  claud: "claude",
  claudes: "claude",
  clade: "claude",
  astro: "astra",
  aster: "astra",
  astrah: "astra",
  tera: "terra",
  tara: "terra",
  tierra: "terra",
  lunar: "luna",
  lunna: "luna",
  loona: "luna",
  opis: "opus",
  opas: "opus",
  oppus: "opus",
  opuss: "opus",
  sonet: "sonnet",
  sonnett: "sonnet",
  sonnets: "sonnet",
  hiku: "haiku",
  haikoo: "haiku",
  haikus: "haiku",
  fabel: "fable",
  gemeni: "gemini",
  gemni: "gemini",
  jemini: "gemini",
  geminy: "gemini",
  minstral: "ministral",
  mistrel: "mistral",
  mistrial: "mistral",
  deepseak: "deepseek",
  deapseek: "deepseek",
};
// Ordinary words: read as a model only beside the brand.
const NEAR_GPT: Record<string, string> = {
  soul: "sol",
  sole: "sol",
  saul: "sol",
  soll: "sol",
};
// "Cloud opus 4.8": only right before a Claude family or version.
const CLOUD = /\bcloud(?=[\s-]+(?:fable|opus|sonn?et|haiku|mythos)\b)/giu;
// Longer names, one letter off ("sonnnet", "hydrogin").
const LONG_WORDS = [
  "claude",
  "sonnet",
  "haiku",
  "mythos",
  "gemini",
  "mistral",
  "ministral",
  "magistral",
  "mixtral",
  "deepseek",
  "hydrogen",
];

function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let x = a.length - 1;
  let y = b.length - 1;
  while (x >= i && y >= i && a[x] === b[y]) {
    x--;
    y--;
  }
  const left = x - i + 1;
  const right = y - i + 1;
  if (left <= 1 && right <= 1) return true;
  // Two neighbours swapped.
  return left === 2 && right === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
}

// The text with slips put right, and for each position where it came from.
function corrected(text: string) {
  const gpt = /\b(gpt|gtp|chat\s?gpt|open\s?ai)\b/iu.test(text);
  let out = "";
  const from: number[] = [];
  const push = (s: string, at: number, length: number) => {
    // The last letter maps to the last one written, whatever the lengths.
    for (let i = 0; i < s.length; i++)
      from.push(
        at + (i === s.length - 1 ? length - 1 : Math.min(i, length - 1)),
      );
    out += s;
  };
  const source = text.replace(CLOUD, (m) => `${m.slice(0, 2)}aud`);
  let last = 0;
  for (const m of source.matchAll(/\p{L}+/gu)) {
    push(source.slice(last, m.index), last, m.index - last);
    const word = m[0].toLowerCase();
    const right =
      (Object.hasOwn(SLIPS, word) && SLIPS[word]) ||
      (gpt && Object.hasOwn(NEAR_GPT, word) && NEAR_GPT[word]) ||
      (word.length >= 5 &&
        !LONG_WORDS.includes(word) &&
        LONG_WORDS.find((w) => oneOff(word, w))) ||
      m[0];
    push(right, m.index, m[0].length);
    last = m.index + m[0].length;
  }
  push(source.slice(last), last, source.length - last);
  from.push(text.length);
  return { out, from };
}

// ── Patterns ────────────────────────────────────────────────────────────

const SEP = String.raw`[\s\-_()]*`;
const START = String.raw`(?<![\p{L}\d]|\d[.,])`;
// Not the start of a longer version or word; a dated ID ends in eight digits.
const END = String.raw`(?:${SEP}preview)?(?:-\d{8})?(?![\p{L}\d]|[.\-]\d)`;
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "6.2" also as "6-2" and "6 point 2"; "K3.1" as "k 3.1".
const piece = (token: string) =>
  token
    .split(/(?<=\p{L})(?=\d)/u)
    .map((part) => {
      if (/^\d+$/.test(part)) return `${part}(?:\\.0)?`;
      const sides = /^\d+\.\d+/.test(part) ? part.split(".") : [part];
      return sides.map(literal).join(String.raw`(?:\.|-|\s?point\s?)`);
    })
    .join(SEP);

const tokensOf = (name: string) =>
  name
    .replace("DeepSeek", "Deep Seek")
    .split(/[\s()-]+/)
    .filter((t) => t !== "" && t !== "Preview");
const join = (tokens: string[]) => tokens.map(piece).join(SEP);
const isVersion = (t: string) => /^\d/.test(t) && !/b$/i.test(t);

interface Shape {
  brand: string;
  version: string | undefined;
  family: string | undefined; // set where the family alone names the maker
}
const FAMILIES = /^(astra|sol|terra|luna|fable|opus|sonnet|haiku|mythos)$/i;

function shapeOf(name: string): Shape {
  const tokens = tokensOf(name);
  return {
    brand: tokens[0] ?? "",
    version: tokens.find(isVersion),
    family: tokens.find((t) => FAMILIES.test(t)),
  };
}

// Every way a name is written, the usual order first.
function patternsOf(name: string): string[] {
  const tokens = tokensOf(name);
  const { brand, version, family } = shapeOf(name);
  if (version && family) {
    const maybe = `(?:${piece(brand)}${SEP})?`;
    const before = `${piece(version)}${SEP}${piece(family)}`;
    const after = `${piece(family)}${SEP}${piece(version)}`;
    const usual = tokens.indexOf(version) < tokens.indexOf(family);
    return (usual ? [before, after] : [after, before]).map((p) => maybe + p);
  }
  const all = [join(tokens)];
  // "Gemini 4 Carbon", as well as "Gemini Carbon".
  if (/^Gemini \p{L}+$/u.test(name))
    all.push(join([brand, "4", ...tokens.slice(1)]));
  // "3.8 flash", "5.5 pro": a version and a word name the model without its
  // brand; a version alone does not.
  if (version && tokens.length > 2 && /^(GPT|Gemini)$/.test(brand))
    all.push(join(tokens.slice(1)));
  return all;
}

const cache = new WeakMap<
  readonly NamedModel[],
  { exact: { i: number; re: RegExp }[]; shapes: Shape[] }
>();
function compiled(all: readonly NamedModel[]) {
  const known = cache.get(all);
  if (known) return known;
  const exact = all
    .flatMap((m, i) =>
      patternsOf(m.name).map((p, order) => ({
        i,
        order,
        size: tokensOf(m.name).length,
        re: new RegExp(`${START}(?:${p})${END}`, "giu"),
      })),
    )
    // The most specific names first ("GPT-5.5 Pro" before "GPT-5.5"), and
    // for each the usual order before the swapped one.
    .sort((a, b) => a.order - b.order || b.size - a.size);
  const value = { exact, shapes: all.map((m) => shapeOf(m.name)) };
  cache.set(all, value);
  return value;
}

// "3.1 70B", "8x7b". A separator between groups and short runs of digits: this
// also runs on the server, and with optional separators a long number could be
// cut up in more ways than there is time to try.
const NUMBER = String.raw`[a-z]?\d{1,4}(?:\.\d{1,3})?(?:x\d{1,3})?[a-z]?`;
const NUMBERS = String.raw`[\s-]{0,3}${NUMBER}(?:[\s-]{1,3}${NUMBER}){0,3}`;
const OUTSIDE = [
  `(?:llama|grok|qwen|gemma|mixtral|codestral|pixtral|devstral|glm|kimi|minimax|nemotron|jamba)(?:${NUMBERS})?`,
  String.raw`command[\s-]?(?:[ra]\+|r|a[\s-]{0,3}\d{1,4})`,
  `(?:phi|nova|muse)${NUMBERS}`,
  String.raw`nova[\s-]{1,3}(?:micro|lite|pro|premier)`,
].join("|");

const BRANDS: [RegExp, string][] = [
  [/gpt/iu, "OpenAI"],
  [/claude/iu, "Anthropic"],
  [/gemini/iu, "Google"],
  [/mi(?:ni)?stral|magistral/iu, "Mistral"],
  [/deep[\s-]*seek/iu, "DeepSeek"],
];
const providerOf = (said: string) =>
  BRANDS.find(([r]) => r.test(said))?.[1] ?? "";

// ── Reading ─────────────────────────────────────────────────────────────

export function readNames<T extends NamedModel>(
  text: string,
  all: readonly T[],
  gone: readonly RetiredModel[] = [],
): Names<T> {
  const { out, from } = corrected(text);
  const { exact, shapes } = compiled(all);
  let left = out;
  const found: { at: number; i: number }[] = [];
  const odd: (UnclearName & { at: number })[] = [];
  const taken: [number, number][] = [];
  const said = (at: number, length: number) =>
    text.slice(from[at], from[at + length - 1] + 1);
  // Takes every match out of what is left, keeping its length.
  const take = (re: RegExp, on: (m: RegExpMatchArray) => boolean) => {
    left = left.replace(re, (...args) => {
      const groups = typeof args.at(-1) === "object";
      const at = args.at(groups ? -3 : -2) as number;
      const m = Object.assign([args[0]] as unknown as RegExpMatchArray, {
        index: at,
      });
      if (!on(m)) return args[0];
      taken.push([from[at] as number, from[at + args[0].length - 1] as number]);
      return " ".repeat(args[0].length);
    });
  };

  for (const { i, re } of exact)
    take(re, (m) => {
      found.push({ at: m.index ?? 0, i });
      return true;
    });
  // Shut down, by full name ("GPT-5 mini", "o3").
  for (const g of gone)
    for (const p of patternsOf(g.name))
      take(new RegExp(`${START}(?:${p})${END}`, "giu"), (m) => {
        const at = m.index ?? 0;
        odd.push({
          at,
          said: said(at, m[0].length),
          options: [g.instead],
          gone: g,
        });
        return true;
      });
  // "GPT 6.3, Astra": the brand's version, a comma, its family.
  take(
    new RegExp(
      `${START}gpt${SEP}(\\d(?:\\.\\d)?),?\\s*(astra|sol|terra|luna)${END}`,
      "giu",
    ),
    (m) => {
      const part = /(\d(?:\.\d)?),?\s*(\p{L}+)$/u.exec(m[0]);
      const i = shapes.findIndex(
        (s) =>
          s.version === part?.[1] &&
          s.family?.toLowerCase() === part?.[2].toLowerCase(),
      );
      if (i < 0) return false;
      found.push({ at: m.index ?? 0, i });
      return true;
    },
  );

  const names = (keep: (s: Shape, m: T) => boolean) =>
    all.filter((m, i) => keep(shapes[i] as Shape, m)).map((m) => m.name);
  const has = (keep: (s: Shape, m: T) => boolean) =>
    found.some(({ i }) => keep(shapes[i] as Shape, all[i] as T));

  // A brand with a version that is not one model: "GPT 6.2", "Claude 4.8".
  take(
    new RegExp(
      `${START}(gpt|claude|gemini|mistral|ministral|deep${SEP}seek)${SEP}v?\\d+(?:[.\\-]\\d+)?[a-z]?(?![\\d]|\\.\\d)`,
      "giu",
    ),
    (m) => {
      const at = m.index ?? 0;
      const version = /\d+(?:[.-]\d+)?[a-z]?$/iu.exec(m[0])?.[0] ?? "";
      const same = version.replace("-", ".").toLowerCase();
      const provider = providerOf(m[0]);
      const fits = (s: Shape, x: T) =>
        x.providerLabel === provider &&
        s.version?.toLowerCase().replace(/^v/, "") === same;
      if (!has(fits)) {
        const options = names(fits);
        odd.push({ at, said: said(at, m[0].length), options });
      }
      return true;
    },
  );
  // Other makers' models, with whatever version follows: "Llama 3.1 70B",
  // "Grok 4". Those that are ordinary words too need the version. Offered:
  // our models of the same name, if any.
  take(
    new RegExp(`${START}(?:${OUTSIDE})(?![\\p{L}\\d]|\\.\\d)`, "giu"),
    (m) => {
      const at = m.index ?? 0;
      const word = /^\p{L}+/u.exec(m[0])?.[0].toLowerCase() ?? "";
      const own = (_: Shape, x: T) => x.name.toLowerCase().startsWith(word);
      if (!has(own))
        odd.push({ at, said: said(at, m[0].length), options: names(own) });
      return true;
    },
  );
  // A family without a version: "Opus", "Soul". Only where the text is about
  // that maker's models.
  take(
    new RegExp(
      `${START}(astra|sol|terra|luna|fable|opus|sonnet|haiku)${END}`,
      "giu",
    ),
    (m) => {
      const word = m[0].toLowerCase();
      const fits = (s: Shape) => s.family?.toLowerCase() === word;
      const provider = all[shapes.findIndex(fits)]?.providerLabel;
      if (provider === undefined) return false;
      const at = m.index ?? 0;
      const about =
        /\b(gpt|claude|openai|open ai|anthropic)\b/iu.test(out) ||
        has((_, x) => x.providerLabel === provider) ||
        /\b(on|use|uses|using|with|run|runs|running|models?|models? (?:is|are))\s+$/iu.test(
          out.slice(0, at),
        );
      if (!about) return false;
      if (!has(fits))
        odd.push({ at, said: said(at, m[0].length), options: names(fits) });
      return true;
    },
  );
  // A brand alone, and nothing else of that maker: "Claude", "ChatGPT".
  take(new RegExp(`${START}(gpt|claude|gemini)(?![\\p{L}])`, "giu"), (m) => {
    const at = m.index ?? 0;
    const provider = providerOf(m[0]);
    const mine = (_: Shape, x: T) => x.providerLabel === provider;
    const asked = odd.some(
      (o) => providerOf(corrected(o.said).out) === provider,
    );
    const options = names(mine);
    if (options.length > 0 && !has(mine) && !asked)
      odd.push({ at, said: said(at, m[0].length), options });
    return true;
  });

  const hits = [
    ...new Set(found.sort((a, b) => a.at - b.at).map(({ i }) => all[i] as T)),
  ];
  const seen = new Set<string>();
  const unclear = odd
    .sort((a, b) => a.at - b.at)
    .filter(({ said: s }) => {
      const key = s.toLowerCase();
      return seen.has(key) ? false : seen.add(key);
    })
    .map(({ at: _, ...u }) => u);
  // Blank the names out of the visitor's own text, by where they were.
  let rest = text;
  for (const [a, b] of taken)
    rest = rest.slice(0, a) + " ".repeat(b - a + 1) + rest.slice(b + 1);
  return { hits, unclear, rest };
}
