import { type DraftLine, type DraftWorkload, LIMITS } from "@/schema/workload";
import {
  clearUnknownModels,
  emptyLine,
  type ModelChoice,
  toWorkload,
} from "./draft";

// Equal in every field, `inferred` included (confirming a default is an edit).
const same = (a: DraftLine, b: DraftLine) =>
  (Object.keys(b) as (keyof DraftLine)[]).every(
    (key) => JSON.stringify(a[key]) === JSON.stringify(b[key]),
  );

// Lines read by the AI helper go into the form, first. They take the place of
// the lines it added before (`before`) that the visitor has not changed, and of
// any line that cannot be calculated yet; every other line follows them, up to
// the line limit. A model the form does not offer is cleared for the visitor to
// choose. `replaced` counts the unfinished lines the visitor had typed in.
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
  replaced: number;
} {
  const incoming = clearUnknownModels({ lines }, models).lines;
  const others = draft.lines.filter(
    (line) => !before.some((old) => same(line, old)),
  );
  const kept = others.filter((line) => toWorkload({ lines: [line] }).ok);
  const added = incoming.slice(0, Math.max(0, LIMITS.lines - kept.length));
  return {
    draft: { lines: [...added, ...kept] },
    added,
    kept: kept.length,
    leftOut: incoming.length - added.length,
    // A blank line is no loss, so it is not counted.
    replaced: others.filter(
      (line) => !kept.includes(line) && !same(line, emptyLine(line.id)),
    ).length,
  };
}

const count = (n: number, kind = "") => `${n} ${kind}line${n === 1 ? "" : "s"}`;

export function filledMessage({
  added,
  kept,
  leftOut,
  replaced,
}: {
  added: DraftLine[];
  kept: number;
  leftOut: number;
  replaced: number;
}): string {
  return [
    kept === 0
      ? `Found ${count(added.length + leftOut)}.`
      : `Added ${count(added.length)} above the ${kept} already here.`,
    replaced > 0 && `Replaced ${count(replaced, "unfinished ")}.`,
    added.some((line) => line.inferred.length > 0) &&
      "Check the values marked • in each line, then press Calculate.",
    leftOut > 0 &&
      `${count(leftOut)} did not fit (the form holds up to ${LIMITS.lines}) and ${leftOut === 1 ? "was" : "were"} left out.`,
  ]
    .filter(Boolean)
    .join(" ");
}
