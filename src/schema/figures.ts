// How the report writes a figure. The engine's sentences use the same words and
// amounts as the page, so both read them from here. A leaf: no imports.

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
export const DUST = 1e-6;

// Under $100 to the cent, from $100 to the dollar. A real amount under a cent
// is "<$0.01", so it never reads as nothing; dust is "$0", never "-$0".
export function formatUsd(n: number): string {
  const abs = Math.abs(n);
  if (abs < DUST) return "$0";
  if (abs < 0.005) return "<$0.01";
  return (abs < 99.995 ? cents : dollars).format(n);
}

// A share of 0 to 1 as a whole percentage, never reading as nothing or as all
// of it when it is neither.
export function percentOf(share: number): string {
  const rounded = Math.round(share * 100);
  if (rounded === 0) return "under 1%";
  return rounded === 100 && share < 1 ? "over 99%" : `${rounded}%`;
}
