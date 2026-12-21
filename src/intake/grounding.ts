// Traces a number the model returned back to the visitor's own words. A number
// that cannot be traced is kept but shown as unconfirmed.
//
// ponytail: English magnitude words only ("forty thousand" and other languages'
// number words are not read, so such a number is marked unconfirmed); no unit
// awareness, so a token count can trace a volume; and a made-up number that
// matches a candidate by chance counts as traced.

const NUMBER =
  /(\d+(?:,\d{3})*(?:\.\d+)?)(?:(bn|[kmb])\b|\s*(thousand|million|billion)\b)?/gi;
const SCALE: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
};
const RANGE_GAP = /^\s*(?:to|-|–)\s*$/i;
// ponytail: the check is O(n³) in the numbers found, so only the first 60 are
// used; a later number cannot trace a value and the value is marked instead.
const MAX_NUMBERS = 60;

// Numbers a person wrote: "3,000", "2.5", "40k", "2.5m", "3 million".
export function numbersIn(text: string): number[] {
  const found: number[] = [];
  let prev: { base: number; scaled: boolean; end: number } | undefined;
  for (const m of text.matchAll(NUMBER)) {
    const base = Number(m[1].replaceAll(",", ""));
    const word = (m[2] ?? m[3])?.toLowerCase();
    found.push(word ? base * SCALE[word] : base);
    // "2 to 3 million": the magnitude covers both ends of the range.
    const gap = prev && text.slice(prev.end, m.index);
    if (word && prev && !prev.scaled && gap && RANGE_GAP.test(gap)) {
      found.push(prev.base * SCALE[word]);
    }
    prev = { base, scaled: word !== undefined, end: m.index + m[0].length };
  }
  return found;
}

// True when `value` is, within 0.5, a number in the text, or one made from them
// by a step the prompt allows: × 30 (daily), × 30 ÷ 7 (weekly), the midpoint of
// two (a range), or the product of two or three, optionally × 30.
export function isGrounded(value: number, text: string): boolean {
  const ns = numbersIn(text).slice(0, MAX_NUMBERS);
  const near = (c: number) => Math.abs(c - value) <= 0.5;
  for (let i = 0; i < ns.length; i++) {
    const a = ns[i];
    if (near(a) || near(a * 30) || near((a * 30) / 7)) return true;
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
