import { DUST, formatUsd } from "@/schema/figures";

export { formatUsd };

const cents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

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

// Shows as "$0": a saving the report draws as "—".
export const isZeroUsd = (n: number): boolean => formatUsd(n) === "$0";

// "1 request", "0 requests", "1,200,000 requests".
export const plural = (n: number, word: string): string =>
  `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
