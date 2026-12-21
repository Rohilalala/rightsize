"use client";

import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { secondary } from "@/components/control";
import {
  type DraftLine,
  type DraftWorkload,
  LIMITS,
  type Workload,
} from "@/schema/workload";
import { emptyLine, formErrors, type ModelChoice, toWorkload } from "./draft";
import { LineEditor } from "./LineEditor";

export const button =
  "min-h-11 rounded-full px-5 text-center font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50";

// The workload step's rows: the plain-English helper (`helper`), one row per
// line, then the add control; Calculate below. Which rows are open is view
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
  helper?: ReactNode;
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

  // Rows seen so far and the open ones. A line seen for the first time (the
  // saved draft arriving, lines the helper added) gets its opening rule here,
  // during render, so it never shows closed first.
  const [rows, setRows] = useState(() => ({
    seen: new Set(draft.lines.map((l) => l.id)) as ReadonlySet<string>,
    open: new Set(
      draft.lines.filter(opensWhenSeen).map((l) => l.id),
    ) as ReadonlySet<string>,
  }));
  const unseen = draft.lines.filter((l) => !rows.seen.has(l.id));
  // A line left alone (the others removed) is open, and stays open in its own
  // right, so adding a line or using the helper later never closes it.
  const alone =
    draft.lines.length === 1 && !rows.open.has(draft.lines[0].id)
      ? draft.lines[0].id
      : null;
  if (unseen.length === 0 && alone)
    setRows({ ...rows, open: new Set([...rows.open, alone]) });
  if (unseen.length > 0)
    setRows({
      seen: new Set([...rows.seen, ...unseen.map((l) => l.id)]),
      open: new Set([
        ...rows.open,
        ...draft.lines
          .filter((l, i) => !rows.seen.has(l.id) && opensWhenSeen(l, i))
          .map((l) => l.id),
      ]),
    });
  const setOpen = (ids: string[], open: boolean) =>
    setRows((r) => {
      const next = new Set(r.open);
      for (const id of ids) open ? next.add(id) : next.delete(id);
      return { ...r, open: next };
    });
  const isOpen = (line: DraftLine) =>
    rows.open.has(line.id) || line.id === alone;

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
    if (first) document.getElementById(first)?.focus();
  }

  function remove(i: number) {
    // The Remove button disappears; hand focus to a control that stays.
    flushSync(() => onChange({ lines: draft.lines.filter((_, j) => j !== i) }));
    addButton.current?.focus();
  }

  const row = "rounded-row";
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {/* A well 6 px inside the step card's edge, holding the rows. */}
      <ul className="-mx-[18px] grid gap-1 rounded-well bg-well p-[5px] max-[480px]:-mx-2.5">
        {props.helper && <li className={row}>{props.helper}</li>}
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
        <li className="flex flex-col gap-2 px-[13px] py-2 sm:flex-row sm:items-center sm:gap-3 max-[480px]:px-3">
          <button
            ref={addButton}
            type="button"
            // aria-disabled, not disabled: the button keeps focus at the limit,
            // so a keyboard user hears why it stopped working.
            aria-disabled={full || undefined}
            aria-describedby={full ? "line-limit" : undefined}
            onClick={() => {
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
            <p id="line-limit" className="text-[13px] text-muted">
              Up to {LIMITS.lines} lines
            </p>
          )}
        </li>
      </ul>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className={`${button} bg-accent text-on-accent hover:bg-accent-hover max-sm:w-full`}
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
