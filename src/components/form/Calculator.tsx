"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { createReport } from "@/app/actions";
import type { DraftLine, DraftWorkload, Workload } from "@/schema/workload";
import { DescribeBox } from "./DescribeBox";
import { clearUnknownModels, emptyLine, type ModelChoice } from "./draft";
import { mergeLines } from "./merge";
import { reportOutcome } from "./outcome";
import { forSave, parseSaved, STORAGE_KEY, serialize } from "./saved";
import { WorkloadForm } from "./WorkloadForm";

// Rendered on the server and on the first client render, so hydration matches.
// After mount the saved draft (or a fresh line with a client-made ID) replaces it.
const FIRST_RENDER: DraftWorkload = { lines: [emptyLine("first-render")] };

export function Calculator({ models }: { models: ModelChoice[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<DraftWorkload | null>(null);
  // True until createReport answers and, on success, the report has loaded.
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // Lines the plain-English helper put in the form: their rows open.
  const [filledIds, setFilledIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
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
    const before = new Set(draft.lines.map((l) => l.id));
    setFilledIds(
      new Set(
        merged.draft.lines.filter((l) => !before.has(l.id)).map((l) => l.id),
      ),
    );
    change(merged.draft);
    return merged.leftOut;
  }

  function calculate(workload: Workload) {
    setFormError(undefined);
    startTransition(async () => {
      const outcome = reportOutcome(
        await createReport(workload).catch((thrown: unknown) => ({ thrown })),
      );
      if ("navigateTo" in outcome) return router.push(outcome.navigateTo);
      // Render the message first, then move focus to it.
      flushSync(() => setFormError(outcome.message));
      document.getElementById("form-error")?.focus();
    });
  }

  return (
    <div
      inert={draft === null}
      aria-busy={pending}
      className="flex flex-col gap-6"
    >
      <WorkloadForm
        helper={<DescribeBox onFill={fill} />}
        filled={filledIds}
        draft={draft ?? FIRST_RENDER}
        onChange={change}
        models={models}
        onCalculate={calculate}
        pending={pending}
        formError={formError}
      />
    </div>
  );
}
