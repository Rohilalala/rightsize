import { type NamedModel, readNames } from "@/components/home/names";

// The IDs of the models a description names exactly, in any spelling the
// prompt box reads.
export const namedModels = (
  description: string,
  models: readonly (NamedModel & { id: string })[],
): string[] => readNames(description, models).hits.map((m) => m.id);

// Traces a number the model returned back to the visitor's own words. A number
// that cannot be traced is kept but shown as unconfirmed. Two strengths:
// `isStated` (token counts: the number must be written) and `isGrounded`
// (volumes: the number may also come from the arithmetic the prompt allows).
//
// ponytail: English magnitude words only ("forty thousand" and other languages'
// number words are not read, so such a number is marked unconfirmed); no unit
// awareness, so a token count can ground a volume; a made-up volume that matches
// a candidate by chance counts as grounded; digits after a letter or a letter
// and hyphen ("GPT-4", "Qwen3.5") are names, but a spaced version number
// ("Sonnet 4.6") is still read as a number.

// A number not glued to a name, with an optional magnitude: "3,000", "2.5",
// "40k", "2.5m", "3bn", "3 million". A bare "b" is not read as billion,
// because "9B" in model names means parameters.
const NUMBER =
  /(?<![\p{L}\d]|\p{L}-|\d[.,])(\d+(?:,\d{3})*(?:\.\d+)?)(?:(bn|[km])\b|\s*(thousand|million|billion)\b)?/giu;
const SCALE: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  million: 1e6,
  bn: 1e9,
  billion: 1e9,
};
// "2 to 3", "2-3", "2–3", and "between 2 and 3".
const RANGE_GAP = /^\s*(?:to|-|–)\s*$/i;
const AND_GAP = /^\s+and\s+$/i;
const BETWEEN = /\bbetween\s+$/i;
// ponytail: isGrounded is O(n³) in the numbers found, so only the first 60 are
// used; a later number cannot ground a value and the value is marked instead.
const MAX_NUMBERS = 60;

function scan(text: string) {
  const numbers: number[] = [];
  const ranges: [number, number][] = [];
  let prev:
    | {
        value: number;
        base: number;
        scaled: boolean;
        start: number;
        end: number;
      }
    | undefined;
  for (const m of text.matchAll(NUMBER)) {
    const base = Number(m[1].replaceAll(",", ""));
    const word = (m[2] ?? m[3])?.toLowerCase();
    const value = word ? base * SCALE[word] : base;
    numbers.push(value);
    const gap = prev ? text.slice(prev.end, m.index) : "";
    const between =
      prev &&
      AND_GAP.test(gap) &&
      BETWEEN.test(text.slice(Math.max(0, prev.start - 10), prev.start));
    if (prev && (RANGE_GAP.test(gap) || between)) {
      // "2 to 3 million": the magnitude covers both ends of the range.
      const low = word && !prev.scaled ? prev.base * SCALE[word] : prev.value;
      if (low !== prev.value) numbers.push(low);
      ranges.push([low, value]);
    }
    prev = {
      value,
      base,
      scaled: word !== undefined,
      start: m.index,
      end: m.index + m[0].length,
    };
  }
  return { numbers, ranges };
}

// Numbers a person wrote, with magnitudes applied.
export function numbersIn(text: string): number[] {
  return scan(text).numbers;
}

// True when `value` is, within 0.5, a number written in the text or the
// midpoint of a range written in it. Used for token counts, where the prompt
// allows no arithmetic.
export function isStated(value: number, text: string): boolean {
  const { numbers, ranges } = scan(text);
  const near = (c: number) => Math.abs(c - value) <= 0.5;
  return numbers.some(near) || ranges.some(([a, b]) => near((a + b) / 2));
}

// True when `value` is, within 0.5, a number in the text, or one made from them
// by a step the prompt allows for volumes: × 30 (daily), × 30 ÷ 7 (weekly),
// ÷ 12 (yearly), the midpoint of two (a range), or the product of two or three,
// optionally × 30.
export function isGrounded(value: number, text: string): boolean {
  const ns = numbersIn(text).slice(0, MAX_NUMBERS);
  const near = (c: number) => Math.abs(c - value) <= 0.5;
  for (let i = 0; i < ns.length; i++) {
    const a = ns[i];
    if (near(a) || near(a * 30) || near((a * 30) / 7) || near(a / 12)) {
      return true;
    }
    for (let j = i + 1; j < ns.length; j++) {
      const ab = a * ns[j];
      if (near((a + ns[j]) / 2) || near(ab) || near(ab * 30)) return true;
      for (let k = j + 1; k < ns.length; k++) {
        if (near(ab * ns[k]) || near(ab * ns[k] * 30)) return true;
      }
    }
  }
  return false;
}
