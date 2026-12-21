import type { ReactNode } from "react";
import {
  QUALITIES,
  type QualityReq,
  TASKS,
  type TaskType,
} from "@/schema/workload";
import { type ModelChoice, wholeNumber } from "./draft";

// Presentational pieces shared by every field of a line.

export const control =
  "min-h-11 w-full rounded-lg border border-control bg-surface px-3 text-base placeholder:text-muted aria-invalid:border-2 aria-invalid:border-danger";

// The IDs of a field's describing texts, built only here.
export const helpId = (id: string) => `${id}-help`;
const readoutId = (id: string) => `${id}-readout`;
const errorId = (id: string) => `${id}-error`;

export function Badge() {
  return (
    <span className="inline-flex h-5 items-center justify-center rounded-full bg-warning-tint px-2 text-center text-xs font-medium text-warning-ink">
      default, please check
    </span>
  );
}

// Props for an input: its id, what describes it (element IDs), and its error.
export function aria(
  id: string,
  error?: string,
  describedBy: (string | false | undefined)[] = [],
) {
  const ids = [...describedBy, error && errorId(id)].filter(Boolean).join(" ");
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": ids || undefined,
  };
}

export function Field(props: {
  id: string;
  label: string;
  inferred?: boolean;
  help?: string;
  readout?: string; // a number restated for reading, in the mono face
  error?: string;
  wide?: boolean;
  // The control carries its own whitespace (a 44 px range), so drop the
  // spacing around it instead of pulling it into its neighbours.
  flush?: boolean;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { id, label, inferred, help, readout, error, wide, flush, aside } =
    props;
  // Label, control, and messages sit on the parent grid's rows (subgrid), so
  // two fields side by side keep their controls level when one label wraps.
  return (
    <div
      className={`row-span-3 grid grid-rows-subgrid gap-y-0 ${wide ? "sm:col-span-2" : ""}`}
    >
      <div
        className={`flex items-start justify-between gap-2 ${flush ? "" : "mb-1.5"}`}
      >
        <label
          htmlFor={id}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium"
        >
          {label}
          {inferred && <Badge />}
        </label>
        {aside}
      </div>
      {props.children}
      <div
        className={`flex flex-col gap-1 text-[13px] empty:hidden ${flush ? "" : "pt-1.5"}`}
      >
        {readout && (
          <p id={readoutId(id)} className="font-mono tabular-nums text-muted">
            {readout}
          </p>
        )}
        {help && (
          <p id={helpId(id)} className="text-muted">
            {help}
          </p>
        )}
        {error && (
          <p id={errorId(id)} className="font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

// A whole-number field: typed values are rounded and clamped into 0 … max,
// and an empty field reaches onChange as null.
export function NumberField(props: {
  id: string;
  label: string;
  inferred: boolean;
  error?: string;
  help?: string;
  describedBy?: string; // another field's helper that also describes this one
  value: number | null;
  max: number;
  unit: string; // "requests a month", "tokens"
  onChange: (n: number | null) => void;
  onBlur: () => void;
}) {
  const { id, value, error, help } = props;
  const readout =
    value !== null && value >= 1000
      ? `${value.toLocaleString("en-US")} ${props.unit}`
      : undefined;
  return (
    <Field
      id={id}
      label={props.label}
      inferred={props.inferred}
      help={help}
      readout={readout}
      error={error}
    >
      <input
        {...aria(id, error, [
          readout && readoutId(id),
          help && helpId(id),
          props.describedBy,
        ])}
        type="number"
        inputMode="numeric"
        min="0"
        max={props.max}
        step="1"
        value={value === null || Number.isNaN(value) ? "" : value}
        onChange={(e) => props.onChange(wholeNumber(e.target.value, props.max))}
        onBlur={props.onBlur}
        className={`${control} font-mono tabular-nums`}
      />
    </Field>
  );
}

export function ShareSlider(props: {
  id: string;
  label: string;
  help?: string;
  value: number; // 0 … 1
  inferred: boolean;
  onChange: (share: number) => void;
}) {
  const { id, value, onChange, ...rest } = props;
  const pct = Math.round(value * 100);
  return (
    <Field
      id={id}
      {...rest}
      wide
      flush
      aside={
        <output htmlFor={id} className="font-mono text-sm tabular-nums">
          {pct}%
        </output>
      }
    >
      <input
        {...aria(id, undefined, [rest.help && helpId(id)])}
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        aria-valuetext={`${pct} percent`}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="h-11 w-full"
      />
    </Field>
  );
}

export function Check(props: {
  id: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  help?: string;
  inferred: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { id, label, checked, disabled, help, inferred, onChange } = props;
  return (
    <div>
      <label
        htmlFor={id}
        className="flex min-h-11 items-center gap-3 text-sm font-medium has-disabled:text-muted"
      >
        <input
          {...aria(id, undefined, [help && helpId(id)])}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="size-4 shrink-0"
        />
        {label}
        {inferred && <Badge />}
      </label>
      {help && (
        <p id={helpId(id)} className="text-[13px] text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

const QUALITY_TEXT: Record<QualityReq, [string, string]> = {
  frontier: ["Must stay frontier", "Only top-rated models"],
  good_enough: ["Good enough is fine", "Top-rated or strong models"],
  cheapest: ["Cheapest that works", "Anything rated adequate or better"],
};

export function QualityField(props: {
  name: string;
  value: QualityReq;
  inferred: boolean;
  onChange: (q: QualityReq) => void;
}) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">
        Quality requirement {props.inferred && <Badge />}
      </legend>
      <div className="grid gap-2">
        {QUALITIES.map((q) => (
          <label
            key={q}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-hairline px-3 py-2.5 has-checked:border-accent has-checked:bg-accent-tint"
          >
            <input
              type="radio"
              name={props.name}
              value={q}
              checked={props.value === q}
              onChange={() => props.onChange(q)}
              className="mt-0.5 size-4 shrink-0"
            />
            <span>
              <span className="block text-sm font-medium">
                {QUALITY_TEXT[q][0]}
              </span>
              <span className="block text-[13px] text-muted">
                {QUALITY_TEXT[q][1]}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Current models first, then older ones in their own group.
export function ModelOptions({ models }: { models: ModelChoice[] }) {
  const option = (m: ModelChoice) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  );
  const older = models.filter((m) => m.legacy);
  return (
    <>
      {models.filter((m) => !m.legacy).map(option)}
      {older.length > 0 && (
        <optgroup label="Older models">{older.map(option)}</optgroup>
      )}
    </>
  );
}

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification or extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG or Q&A",
  agentic: "Agentic or multi-step",
};

export function TaskOptions() {
  return TASKS.map((t) => (
    <option key={t} value={t}>
      {TASK_LABELS[t]}
    </option>
  ));
}
