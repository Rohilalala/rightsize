import { type DraftWorkload, draftWorkloadSchema } from "@/schema/workload";
import { emptyDraft, emptyLine } from "./draft";

export const STORAGE_KEY = "workload:v1";
// The lines the AI helper last added, in the same shape as the draft.
export const HELPED_KEY = "workload:helped:v1";

export function parseSaved(raw: string | null): DraftWorkload {
  try {
    return draftWorkloadSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return emptyDraft();
  }
}

export function serialize(draft: DraftWorkload): string {
  return JSON.stringify(draft);
}

// What to write to storage: each line that is valid on its own is saved as it
// is; an invalid line (an emptied token field) keeps its last saved version,
// or an empty line with the same id, so one bad field never blocks the others.
export function forSave(
  previous: DraftWorkload,
  next: DraftWorkload,
): DraftWorkload {
  return {
    lines: next.lines.map((line) =>
      draftWorkloadSchema.safeParse({ lines: [line] }).success
        ? line
        : (previous.lines.find((p) => p.id === line.id) ?? emptyLine(line.id)),
    ),
  };
}
