"use client";

import { useEffect, useState } from "react";
import {
  type DraftWorkload,
  draftWorkloadSchema,
  type Workload,
} from "@/schema/workload";
import { emptyLine, type ModelChoice } from "./draft";
import { parseSaved, STORAGE_KEY, serialize } from "./saved";
import { WorkloadForm } from "./WorkloadForm";

// Rendered on the server and on the first client render, so hydration matches.
// After mount the saved draft (or a fresh line with a client-made ID) replaces it.
const FIRST_RENDER: DraftWorkload = { lines: [emptyLine("first-render")] };

export function Calculator({ models }: { models: ModelChoice[] }) {
  const [draft, setDraft] = useState<DraftWorkload | null>(null);
  const [ready, setReady] = useState<Workload | null>(null);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage blocked by the browser: start empty.
    }
    setDraft(parseSaved(raw));
  }, []);

  function change(next: DraftWorkload) {
    setDraft(next);
    setReady(null);
    // An emptied token field would not reload; keep the last draft that does.
    if (!draftWorkloadSchema.safeParse(next).success) return;
    try {
      localStorage.setItem(STORAGE_KEY, serialize(next));
    } catch {
      // Storage full or blocked: the form still works, it just won't persist.
    }
  }

  const n = ready?.lines.length ?? 0;
  return (
    <>
      <WorkloadForm
        draft={draft ?? FIRST_RENDER}
        onChange={change}
        models={models}
        onCalculate={setReady}
      />
      <output className="mt-3 block text-[13px] text-muted sm:text-right">
        {ready && `Ready to calculate: ${n} line${n === 1 ? "" : "s"}`}
      </output>
    </>
  );
}
