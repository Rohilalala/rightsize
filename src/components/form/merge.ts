import { type DraftLine, type DraftWorkload, LIMITS } from "@/schema/workload";
import { clearUnknownModels, emptyLine, type ModelChoice } from "./draft";

// The form as first shown: one line equal to a fresh empty line in every
// field but its id, `inferred` included (confirming a default counts as an edit).
function untouched(draft: DraftWorkload): boolean {
  const [only, ...rest] = draft.lines;
  const fresh = emptyLine("");
  return (
    rest.length === 0 &&
    (Object.keys(fresh) as (keyof DraftLine)[]).every(
      (key) =>
        key === "id" ||
        JSON.stringify(only[key]) === JSON.stringify(fresh[key]),
    )
  );
}

// Lines read by the AI helper go into the form: they replace an untouched
// form, otherwise they follow the visitor's own lines up to the line limit.
// A model the form does not offer is cleared for the visitor to choose.
export function mergeLines(
  draft: DraftWorkload,
  lines: DraftLine[],
  models: ModelChoice[],
): { draft: DraftWorkload; leftOut: number } {
  const incoming = clearUnknownModels({ lines }, models).lines;
  const kept = untouched(draft) ? [] : draft.lines;
  const merged = [...kept, ...incoming].slice(0, LIMITS.lines);
  return {
    draft: { lines: merged },
    leftOut: kept.length + incoming.length - merged.length,
  };
}

const count = (n: number) => `${n} line${n === 1 ? "" : "s"}`;

export function filledMessage(found: number, leftOut: number): string {
  const message = `Found ${count(found)}. Check the values marked • in each line, then press Calculate.`;
  return leftOut === 0
    ? message
    : `${message} ${count(leftOut)} did not fit (the form holds up to ${LIMITS.lines}) and ${leftOut === 1 ? "was" : "were"} left out.`;
}
