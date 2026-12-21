import { type DraftWorkload, draftWorkloadSchema } from "@/schema/workload";
import { emptyDraft } from "./draft";

export const STORAGE_KEY = "workload:v1";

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
