"use client";

import { useEffect, useRef, useState } from "react";
import type { DraftLine, DraftWorkload, Workload } from "@/schema/workload";
import { DescribeBox } from "./DescribeBox";
import { clearUnknownModels, emptyLine, type ModelChoice } from "./draft";
import { mergeLines } from "./merge";
import { forSave, parseSaved, STORAGE_KEY, serialize } from "./saved";
import { WorkloadForm } from "./WorkloadForm";

// Rendered on the server and on the first client render, so hydration matches.
// After mount the saved draft (or a fresh line with a client-made ID) replaces it.
const FIRST_RENDER: DraftWorkload = { lines: [emptyLine("first-render")] };

export function Calculator({ models }: { models: ModelChoice[] }) {
  const [draft, setDraft] = useState<DraftWorkload | null>(null);
  const [ready, setReady] = useState<Workload | null>(null);
  // What storage holds now; null until it has been read.
  const saved = useRef<DraftWorkload | null>(null);

  useEffect(() => {
    // Load once per mount. A new `models` array, or StrictMode's second run,
    // must not replace the draft being edited; this effect never writes.
    if (saved.current) return;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage blocked by the browser: start empty.
    }
    const loaded = clearUnknownModels(parseSaved(raw), models);
    saved.current = loaded;
    setDraft(loaded);
  }, [models]);

  function change(next: DraftWorkload) {
    // Before the saved draft is read, a write would overwrite it. The form is
    // inert until then; this guard covers anything that slips through.
    const previous = saved.current;
    if (previous === null) return;
    setDraft(next);
    setReady(null);
    saved.current = forSave(previous, next);
    try {
      localStorage.setItem(STORAGE_KEY, serialize(saved.current));
    } catch {
      // Storage full or blocked: the form still works, it just won't persist.
    }
  }

  // Lines read by the AI helper go into the form; nothing is calculated.
  function fill(lines: DraftLine[]): number {
    if (draft === null) return lines.length;
    const merged = mergeLines(draft, lines, models);
    change(merged.draft);
    return merged.leftOut;
  }

  const n = ready?.lines.length ?? 0;
  return (
    <>
      <div inert={draft === null} className="flex flex-col gap-6">
        <DescribeBox onFill={fill} />
        <WorkloadForm
          draft={draft ?? FIRST_RENDER}
          onChange={change}
          models={models}
          onCalculate={setReady}
        />
      </div>
      <output className="mt-3 block text-[13px] text-muted sm:text-right">
        {ready && `Ready to calculate: ${n} line${n === 1 ? "" : "s"}`}
      </output>
    </>
  );
}
