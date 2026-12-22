import { type DraftLine, type DraftWorkload, LIMITS } from "@/schema/workload";
import { clearUnknownModels, emptyLine, type ModelChoice } from "./draft";

// Equal in every field, `inferred` included (confirming a default is an edit).
const same = (a: DraftLine, b: DraftLine) =>
  (Object.keys(b) as (keyof DraftLine)[]).every(
    (key) => JSON.stringify(a[key]) === JSON.stringify(b[key]),
  );

// The form as first shown: one line equal to a fresh empty line.
const untouched = (draft: DraftWorkload) =>
  draft.lines.length === 1 &&
  same(draft.lines[0], emptyLine(draft.lines[0].id));

// Lines read by the AI helper go into the form. They take the place of an
// untouched form and of the lines it added before (`before`) that the visitor
// has not changed, and follow every other line, up to the line limit. A model
// the form does not offer is cleared for the visitor to choose.
export function mergeLines(
  draft: DraftWorkload,
  lines: DraftLine[],
  models: ModelChoice[],
  before: DraftLine[] = [],
): {
  draft: DraftWorkload;
  added: DraftLine[];
  kept: number;
  leftOut: number;
} {
  const incoming = clearUnknownModels({ lines }, models).lines;
  const kept = untouched(draft)
    ? []
    : draft.lines.filter((line) => !before.some((old) => same(line, old)));
  const added = incoming.slice(0, Math.max(0, LIMITS.lines - kept.length));
  return {
    draft: { lines: [...kept, ...added] },
    added,
    kept: kept.length,
    leftOut: incoming.length - added.length,
  };
}

const count = (n: number) => `${n} line${n === 1 ? "" : "s"}`;

export function filledMessage({
  added,
  kept,
  leftOut,
}: {
  added: DraftLine[];
  kept: number;
  leftOut: number;
}): string {
  return [
    kept === 0
      ? `Found ${count(added.length + leftOut)}.`
      : `Added ${count(added.length)} to the ${kept} already here.`,
    added.some((line) => line.inferred.length > 0) &&
      "Check the values marked • in each line, then press Calculate.",
    leftOut > 0 &&
      `${count(leftOut)} did not fit (the form holds up to ${LIMITS.lines}) and ${leftOut === 1 ? "was" : "were"} left out.`,
  ]
    .filter(Boolean)
    .join(" ");
}
