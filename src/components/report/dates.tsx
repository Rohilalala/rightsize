import type { ReactNode } from "react";

// A sentence with its dates kept whole: a narrow screen would otherwise break
// one at a hyphen.
export function keepDates(text: string): ReactNode {
  return text.split(/(\d{4}-\d{2}-\d{2})/).map((part, i) =>
    i % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: fixed pieces of one string
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
