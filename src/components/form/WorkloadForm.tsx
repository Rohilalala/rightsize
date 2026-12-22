"use client";

import { type FormEvent, type MouseEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { secondary } from "@/components/control";
import { RollLabel } from "@/components/motion/RollLabel";
import {
  type DraftLine,
  type DraftWorkload,
  LIMITS,
  type Workload,
} from "@/schema/workload";
import {
  emptyLine,
  formErrors,
  type ModelChoice,
  nextRows,
  type Rows,
  toWorkload,
} from "./draft";
import { LineEditor } from "./LineEditor";

export const button =
  "min-h-11 rounded-full px-5 text-center font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50";

// A field shows its error when it is left, which pushes the buttons down: a
// press on one keeps focus in the field, so the click lands where it was aimed.
export const holdFocus = (e: MouseEvent) => e.preventDefault();

// The workload step's rows: one row per line, then the add control; Calculate below. Which rows are open is view
// state only, never saved: a row opens when it is the only line, when it is
// first seen with an error or an unconfirmed value (a reload, the helper's
// lines), when it was just added or filled by the helper, and when
// Calculate finds an error in it. Only the visitor closes a row.
export function WorkloadForm(props: {
  draft: DraftWorkload;
  onChange: (d: DraftWorkload) => void;
  models: ModelChoice[];
  onCalculate: (w: Workload) => void;
  pending?: boolean;
  formError?: string;
  // Line IDs the plain-English helper filled; they open when first seen.
  filled?: ReadonlySet<string>;
}) {
  const { draft, onChange, pending = false } = props;
  const [submitted, setSubmitted] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const full = draft.lines.length >= LIMITS.lines;
  const errors = formErrors(draft, props.models);
  const lineErrors = (i: number) =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key]) => key.startsWith(`lines.${i}.`))
        .map(([key, message]) => [key.split(".")[2], message]),
    );
  const opensWhenSeen = (line: DraftLine, i: number) =>
    draft.lines.length === 1 ||
    Object.keys(lineErrors(i)).length > 0 ||
    line.inferred.length > 0 ||
    (props.filled?.has(line.id) ?? false);

  // Rows seen so far and the open ones (`nextRows` in draft.ts). A line seen
  // for the first time (the saved draft arriving, lines the helper added)
  // gets its opening rule here, during render, so it never shows closed
  // first; removed lines are forgotten.
  const [rows, setRows] = useState<Rows>(
    () =>
      nextRows(
        { seen: new Set(), open: new Set() },
        draft.lines,
        opensWhenSeen,
      ) ?? { seen: new Set(), open: new Set() },
  );
  const next = nextRows(rows, draft.lines, opensWhenSeen);
  if (next) setRows(next);
  const setOpen = (ids: string[], open: boolean) =>
    setRows((r) => {
      const next = new Set(r.open);
      for (const id of ids) open ? next.add(id) : next.delete(id);
      return { ...r, open: next };
    });
  const isOpen = (line: DraftLine) => (next ?? rows).open.has(line.id);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = toWorkload(draft);
    const first = Object.keys(errors)[0];
    if (result.ok && first === undefined)
      return props.onCalculate(result.workload);
    // Open every row with an error and render the errors first, so the
    // focused field is visible and announced with its error.
    flushSync(() => {
      setSubmitted(true);
      setOpen(
        draft.lines
          .filter((_, i) => Object.keys(lineErrors(i)).length > 0)
          .map((l) => l.id),
        true,
      );
    });
    if (!first) return;
    // A model cannot be chosen before its provider (LineEditor).
    const provider = document.getElementById(
      first.replace(/modelId$/, "provider"),
    ) as HTMLSelectElement | null;
    const needsProvider = first.endsWith("modelId") && provider?.value === "";
    (needsProvider ? provider : document.getElementById(first))?.focus();
  }

  function remove(i: number) {
    // The Remove button disappears; hand focus to a control that stays.
    flushSync(() => onChange({ lines: draft.lines.filter((_, j) => j !== i) }));
    addButton.current?.focus();
  }

  const row = "p-[5px]";
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <ul className="divide-y divide-hairline rounded-surface shadow-surface">
        {draft.lines.map((line, i) => (
          <li key={line.id} className={row}>
            <LineEditor
              line={line}
              index={i}
              models={props.models}
              errors={lineErrors(i)}
              showErrors={submitted}
              canRemove={draft.lines.length > 1}
              open={isOpen(line)}
              onToggle={
                draft.lines.length > 1
                  ? () => setOpen([line.id], !isOpen(line))
                  : undefined
              }
              onChange={(next) =>
                onChange({
                  lines: draft.lines.map((l, j) => (j === i ? next : l)),
                })
              }
              onRemove={() => remove(i)}
            />
          </li>
        ))}
        <li className="flex flex-col gap-2 px-[18px] py-3 sm:flex-row sm:items-center sm:gap-3 max-[480px]:px-3">
          <button
            ref={addButton}
            type="button"
            // aria-disabled, not disabled: the button keeps focus at the limit,
            // so a keyboard user hears why it stopped working.
            aria-disabled={full || undefined}
            aria-describedby={full ? "line-limit" : undefined}
            onMouseDown={holdFocus}
            onClick={(e) => {
              // Now that the click has landed, leave the field.
              e.currentTarget.focus();
              if (full) return;
              const added = emptyLine();
              setOpen([added.id], true);
              onChange({ lines: [...draft.lines, added] });
            }}
            className={`${button} ${secondary} self-start`}
          >
            Add another line
          </button>
          {full && (
            <p id="line-limit" className="text-[15px] text-muted">
              Up to {LIMITS.lines} lines
            </p>
          )}
        </li>
      </ul>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          onMouseDown={holdFocus}
          className={`${button} bg-action text-on-action hover:bg-action-hover max-sm:w-full`}
        >
          <RollLabel>{pending ? "Calculating…" : "Calculate"}</RollLabel>
        </button>
      </div>
      {props.formError && (
        <p
          id="form-error"
          role="alert"
          tabIndex={-1}
          className="text-[15px] font-medium text-danger"
        >
          {props.formError}
        </p>
      )}
    </form>
  );
}
