const usd = (digits: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const cents = usd(2);
const dollars = usd(0);

// Below a millionth of a dollar is floating-point dust, not an amount.
const DUST = 1e-6;

// Under $100 to the cent, from $100 to the dollar. A real amount under a cent
// is "<$0.01", so it never reads as nothing; dust is "$0", never "-$0".
export function formatUsd(n: number): string {
  const abs = Math.abs(n);
  if (abs < DUST) return "$0";
  if (abs < 0.005) return "<$0.01";
  return (abs < 99.995 ? cents : dollars).format(n);
}

export const formatPct = (share: number): string =>
  `${Math.round(share * 100)}%`;

const perM = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2,
});

// A math-trail input in its unit, read from its key: costs and savings to the
// cent (a sub-cent amount to two significant figures), prices per 1M tokens,
// shares, rates and discounts as percentages, other numbers to four decimal
// places, words as given.
export function formatInput(key: string, v: number | string): string {
  if (typeof v === "string") return v;
  if (/cost|saving/i.test(key))
    return Math.abs(v) >= DUST && Math.abs(v) < 0.005
      ? `$${v.toPrecision(2)}`
      : cents.format(v);
  if (/PerM$/.test(key)) return perM.format(v);
  if (/(share|Share|Rate|Discount)$/.test(key)) return percent.format(v);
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
