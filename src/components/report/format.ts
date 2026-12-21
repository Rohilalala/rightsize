const usd = (digits: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const cents = usd(2);
const dollars = usd(0);

// Under $100 to the cent, from $100 to the dollar. Anything that rounds to
// zero cents is "$0", so floating-point dust never shows as "-$0".
export function formatUsd(n: number): string {
  const abs = Math.abs(n);
  if (abs < 0.005) return "$0";
  return (abs < 99.995 ? cents : dollars).format(n);
}

export const formatPct = (share: number): string =>
  `${Math.round(share * 100)}%`;

// A math-trail input: costs and savings to the cent, other numbers to four
// decimal places, words as given.
export function formatInput(key: string, v: number | string): string {
  if (typeof v === "string") return v;
  if (/cost|saving/i.test(key)) return cents.format(v);
  return v.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

const compact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
// For tight spaces such as chart labels: from $10M, "$12.3M".
export const formatUsdShort = (n: number): string =>
  Math.abs(n) >= 1e7 ? compact.format(n) : formatUsd(n);

// Shows as "$0": a saving the report draws as "—".
export const isZeroUsd = (n: number): boolean => formatUsd(n) === "$0";

// "1 request", "0 requests", "1,200,000 requests".
export const plural = (n: number, word: string): string =>
  `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
