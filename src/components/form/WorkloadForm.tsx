"use client";

import { type FormEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type DraftWorkload, LIMITS, type Workload } from "@/schema/workload";
import { emptyLine, type ModelChoice, toWorkload } from "./draft";
import { LineEditor } from "./LineEditor";

export const button =
  "min-h-11 rounded-lg px-5 font-medium transition-[color,background-color] duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50";

export function WorkloadForm(props: {
  draft: DraftWorkload;
  onChange: (d: DraftWorkload) => void;
  models: ModelChoice[];
  onCalculate: (w: Workload) => void;
  pending?: boolean;
  formError?: string;
}) {
  const { draft, onChange, pending = false } = props;
  const [submitted, setSubmitted] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const full = draft.lines.length >= LIMITS.lines;
  const result = toWorkload(draft);
  const errors = result.ok ? {} : result.errors;
  const lineErrors = (i: number) =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key]) => key.startsWith(`lines.${i}.`))
        .map(([key, message]) => [key.split(".")[2], message]),
    );

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (result.ok) return props.onCalculate(result.workload);
    // Render the errors first, so the focused field is announced with its error.
    flushSync(() => setSubmitted(true));
    document.getElementById(Object.keys(errors)[0])?.focus();
  }

  function remove(i: number) {
    // The Remove button disappears; hand focus to a control that stays.
    flushSync(() => onChange({ lines: draft.lines.filter((_, j) => j !== i) }));
    addButton.current?.focus();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      {draft.lines.map((line, i) => (
        <LineEditor
          key={line.id}
          line={line}
          index={i}
          models={props.models}
          errors={lineErrors(i)}
          showErrors={submitted}
          canRemove={draft.lines.length > 1}
          onChange={(next) =>
            onChange({ lines: draft.lines.map((l, j) => (j === i ? next : l)) })
          }
          onRemove={() => remove(i)}
        />
      ))}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <button
            ref={addButton}
            type="button"
            // aria-disabled, not disabled: the button keeps focus at the limit,
            // so a keyboard user hears why it stopped working.
            aria-disabled={full || undefined}
            aria-describedby={full ? "line-limit" : undefined}
            onClick={() => {
              if (!full) onChange({ lines: [...draft.lines, emptyLine()] });
            }}
            className={`${button} border border-accent bg-surface text-accent hover:bg-accent-tint aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-surface`}
          >
            Add another line
          </button>
          {full && (
            <p id="line-limit" className="text-[13px] text-muted">
              Up to {LIMITS.lines} lines
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={pending}
          className={`${button} bg-accent text-white hover:bg-accent-hover`}
        >
          {pending ? "Calculating…" : "Calculate"}
        </button>
      </div>
      {props.formError && (
        <p
          id="form-error"
          role="alert"
          tabIndex={-1}
          className="text-[13px] font-medium text-danger"
        >
          {props.formError}
        </p>
      )}
    </form>
  );
}
