import type { CSSProperties } from "react";
import { control } from "@/components/control";
import {
  aria,
  Field,
  helpId,
  readoutId,
  Unconfirmed,
} from "@/components/formParts";
import { QUALITY_TEXT, TASK_LABELS } from "@/schema/labels";
import { QUALITIES, type QualityReq, TASKS } from "@/schema/workload";
import { type ModelChoice, wholeNumber } from "./draft";

// Presentational pieces shared by every field of a line.

export { control };
export {
  aria,
  Check,
  Dot,
  Field,
  helpId,
  Unconfirmed,
} from "@/components/formParts";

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

const TICKS = 61;

export function ShareSlider(props: {
  id: string;
  label: string;
  help?: string;
  value: number; // 0 … 1
  inferred: boolean;
  tone: string; // its lever's colour, as a bg-* class
  onChange: (share: number) => void;
}) {
  const { id, value, tone, onChange, ...rest } = props;
  const pct = Math.round(value * 100);
  return (
    <Field
      id={id}
      {...rest}
      wide
      span="xl:col-span-3"
      flush
      aside={
        <output htmlFor={id} className="font-mono text-sm tabular-nums">
          {pct}%
        </output>
      }
    >
      <div className="tick-slider">
        <span aria-hidden="true">
          {Array.from({ length: TICKS }, (_, i) => {
            const at = i / (TICKS - 1);
            const near = Math.max(0, 1 - Math.abs(at - value) * 9);
            return (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed ticks
                key={i}
                className={at <= value ? tone : "bg-control"}
                style={{ "--s": 0.35 + near * 0.65 } as CSSProperties}
              />
            );
          })}
        </span>
        <input
          {...aria(id, undefined, [rest.help && helpId(id)])}
          type="range"
          min={0}
          max={100}
          step={5}
          value={pct}
          aria-valuetext={`${pct} percent`}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
          className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
        />
      </div>
    </Field>
  );
}

export function QualityField(props: {
  name: string;
  value: QualityReq;
  inferred: boolean;
  onChange: (q: QualityReq) => void;
}) {
  return (
    <fieldset className="sm:col-span-2 xl:col-span-4 xl:row-span-3">
      <legend className="mb-1.5 flex items-center gap-2 text-sm font-name tracking-name">
        Quality requirement {props.inferred && <Unconfirmed />}
      </legend>
      {/* A segmented control (app/globals.css, `.segmented`): the native
          radios stay, transparent over each option, and a highlight slides
          to the checked one. Each label still reads "title description"; the checked
          option's description is also shown under the track, for sight. */}
      <div
        className="segmented"
        style={{ "--n": QUALITIES.length } as CSSProperties}
      >
        <span aria-hidden="true" className="segmented-highlight" />
        {QUALITIES.map((q) => (
          <label key={q} className="segmented-option">
            <input
              type="radio"
              name={props.name}
              value={q}
              checked={props.value === q}
              onChange={() => props.onChange(q)}
              // Transparent over the whole option: the click target, and
              // focusable as a native radio (arrow keys, form state).
              className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0"
            />
            {QUALITY_TEXT[q][0]}
            <span className="sr-only"> {QUALITY_TEXT[q][1]}</span>
          </label>
        ))}
      </div>
      <p aria-hidden="true" className="mt-1.5 text-[15px] text-muted">
        {QUALITY_TEXT[props.value][1]}
      </p>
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

export function TaskOptions() {
  return TASKS.map((t) => (
    <option key={t} value={t}>
      {TASK_LABELS[t]}
    </option>
  ));
}
