// A count as people type it, read in the browser. Digits, with thousands
// separators in groups of three (or Indian lakh grouping); a decimal only with
// a unit ("1.5M"). Anything else is null: never a guess.
const UNITS: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  lakh: 1e5,
  lakhs: 1e5,
  m: 1e6,
  mn: 1e6,
  million: 1e6,
  crore: 1e7,
  crores: 1e7,
  bn: 1e9,
  billion: 1e9,
};
const SEPARATOR = String.raw`[,. \u00a0\u2009\u202f'’_]`;
const COUNT = new RegExp(
  String.raw`^([1-9]\d{0,2}(${SEPARATOR})\d{3}(?:\2\d{3})*|[1-9]\d?(?:,\d{2})+,\d{3}|\d+)(?:([.,])(\d+))?\s*(${Object.keys(UNITS).join("|")})?$`,
  "i",
);

export function readCount(typed: string): number | null {
  const m = COUNT.exec(typed.trim());
  if (!m) return null;
  const [, whole = "", separator, point, fraction, unit] = m;
  // "1,500,5k" is neither a grouping nor a decimal.
  if (point && (!unit || point === separator)) return null;
  const digits = whole.replace(/\D/g, "");
  const n =
    Number(fraction ? `${digits}.${fraction}` : digits) *
    (unit ? (UNITS[unit.toLowerCase()] ?? 1) : 1);
  // "1.2345k" is not a whole number; 1.1 million is, rounding error aside.
  return Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : null;
}
