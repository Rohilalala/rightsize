// The pure rules behind the site's motion components (RollingNumber,
// GradeRing, RollingWord, MorphBar). A leaf: no imports, so any client file
// can use it. motion.test.ts checks every rule.

// ── Rolling number ──────────────────────────────────────────────────────

// One glyph of a formatted number. Digits roll; everything else is fixed.
// Keys follow place value (units are "i0" whatever the length), so a digit
// keeps its column when the number grows or shrinks; `rank` orders them.
export interface Glyph {
  key: string;
  ch: string;
  digit: boolean;
  rank: number;
}

// A figure that rolls: an optional prefix ("$", "−$"), digits with
// thousands commas, and an optional fraction. Anything else ("—", "<$0.01")
// does not roll; it moves in as one group.
const ROLLS = /^([^\d<>,.]*)(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d+))?$/;

export function splitGlyphs(value: string): Glyph[] | null {
  const m = ROLLS.exec(value);
  if (!m) return null;
  const [, prefix, int, frac = ""] = m;
  const glyphs: Glyph[] = [];
  if (prefix) glyphs.push({ key: "pre", ch: prefix, digit: false, rank: -1e4 });
  const digits = int.replaceAll(",", "");
  let place = digits.length - 1;
  for (const ch of int) {
    if (ch === ",") {
      // The comma sits just right of the digit at `place + 1`.
      glyphs.push({
        key: `c${place + 1}`,
        ch,
        digit: false,
        rank: -2 * (place + 1) + 1,
      });
    } else {
      glyphs.push({ key: `i${place}`, ch, digit: true, rank: -2 * place });
      place--;
    }
  }
  if (frac) {
    glyphs.push({ key: "pt", ch: ".", digit: false, rank: 1 });
    for (const [i, ch] of [...frac].entries())
      glyphs.push({ key: `f${i + 1}`, ch, digit: true, rank: 2 + i });
  }
  return glyphs;
}

// The number a formatted figure stands for, for the roll's direction.
export const numberOf = (value: string): number => {
  const n = Number(value.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

// A larger number rolls up, a smaller one down; the same, not at all. One
// direction per figure, never per digit.
export function rollDirection(from: string, to: string): "up" | "down" | null {
  const a = numberOf(from);
  const b = numberOf(to);
  return b > a ? "up" : b < a ? "down" : null;
}

// Where a digit's strip starts and ends, as positions in the strip
// 0…9 0…9 (twice, so it can travel either way). Up: forward to the next
// occurrence of the new digit; down: from the old digit's second copy back
// to the new digit. An unchanged digit does not move.
export function rollSpan(
  from: number,
  to: number,
  dir: "up" | "down",
): [number, number] {
  if (from === to) return [from, from];
  return dir === "up" ? [from, to > from ? to : to + 10] : [from + 10, to];
}

// First appearance: column k from the left starts 3 + k digits before its
// value and rolls up to it (a quick spin, never a count through every value).
export function introSpan(digit: number, k: number): [number, number] {
  return [Math.max(0, digit + 10 - (3 + k)), digit + 10];
}

// ── Grade ring ──────────────────────────────────────────────────────────

export const TICKS = 48;
export const litCount = (score: number): number =>
  Math.round((Math.min(Math.max(score, 0), 100) / 100) * TICKS);

// The pause between two ticks of one sweep: 14 ms, or less so a long sweep
// still ends within 520 ms.
export const fillStep = (from: number, to: number): number =>
  from === to ? 14 : Math.min(14, 520 / Math.abs(to - from));

// A tick's delay within a sweep from `from` lit ticks: its distance from
// the sweep's start, so filling up runs clockwise from the old count and
// filling out runs anticlockwise from it.
export const tickDelay = (i: number, from: number, step: number): number =>
  Math.abs(i - from) * step;

// The band colour a letter's ring takes.
export const bandOf = (letter: string): "teal" | "amber" | "danger" =>
  letter === "A" || letter === "B"
    ? "teal"
    : letter === "C"
      ? "amber"
      : "danger";

// ── Grade letter ────────────────────────────────────────────────────────

// The letter strip, worst first, so a better grade is further along and
// rolls up (F → C passes D) and a worse one rolls down.
export const LETTERS = ["F", "D", "C", "B", "A"] as const;
export const letterIndex = (letter: string): number =>
  Math.max(0, LETTERS.indexOf(letter as (typeof LETTERS)[number]));

// ── Strips ──────────────────────────────────────────────────────────────

// What a column shows a window of, one glyph to a line. Drawn by CSS from an
// attribute, so it is never page text.
export const DIGIT_STRIP = "01234567890123456789".split("").join("\n");
export const LETTER_STRIP = LETTERS.join("\n");
