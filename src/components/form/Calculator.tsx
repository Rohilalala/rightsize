"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { createReport } from "@/app/actions";
import type { DraftLine, DraftWorkload, Workload } from "@/schema/workload";
import { clearUnknownModels, emptyLine, type ModelChoice } from "./draft";
import { useFill } from "./fill";
import { filledMessage, mergeLines } from "./merge";
import { reportOutcome } from "./outcome";
import {
  forSave,
  HELPED_KEY,
  parseSaved,
  STORAGE_KEY,
  serialize,
} from "./saved";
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
  // Said once above the rows, after the helper filled them.
  const [filled, setFilled] = useState("");
  // The lines the helper added, kept over a reload: a new answer replaces
  // those the visitor has not changed.
  const helped = useRef<DraftLine[]>([]);
  // What storage holds now; null until it has been read.
  const saved = useRef<DraftWorkload | null>(null);

  useEffect(() => {
    // Load once per mount. A new `models` array, or StrictMode's second run,
    // must not replace the draft being edited; this effect never writes.
    if (saved.current) return;
    let raw: string | null = null;
    let rawHelped: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      rawHelped = localStorage.getItem(HELPED_KEY);
    } catch {
      // Storage blocked by the browser: start empty.
    }
    const loaded = clearUnknownModels(parseSaved(raw), models);
    saved.current = loaded;
    // Cleared the same way, so an unchanged line still matches.
    helped.current = clearUnknownModels(parseSaved(rawHelped), models).lines;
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

  // Lines read by the AI helper (the prompt box at the top of the page) go
  // into the form; nothing is calculated. The page moves here and the message
  // takes focus, so it is read out once and Tab goes on to the lines.
  const fill = useFill();
  useEffect(() => {
    fill.current = (lines) => {
      if (draft === null) return;
      const merged = mergeLines(draft, lines, models, helped.current);
      helped.current = merged.added;
      try {
        localStorage.setItem(HELPED_KEY, serialize({ lines: merged.added }));
      } catch {
        // Storage full or blocked: remembered until the page is left.
      }
      flushSync(() => {
        setFilledIds(new Set(merged.added.map((l) => l.id)));
        change(merged.draft);
        setFilled(filledMessage(merged));
      });
      const message = document.getElementById("form-filled");
      message?.focus({ preventScroll: true });
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      message?.scrollIntoView({ behavior: still ? "auto" : "smooth" });
    };
    return () => {
      fill.current = null;
    };
  });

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
      {filled && (
        <p
          id="form-filled"
          tabIndex={-1}
          className="scroll-mt-28 rounded-row px-4 py-3 ring-1 ring-inset ring-teal"
        >
          {filled}
        </p>
      )}
      <WorkloadForm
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
