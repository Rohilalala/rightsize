import type { ReactNode } from "react";

// Field pieces with no schema import: the label, the control slot and its
// messages (Field), an input's aria props (aria), a checkbox (Check), and the
// unconfirmed-value mark. The workload form gets them through form/Field.tsx;
// the report page's lead form imports them from here, so it never loads the
// workload schema or zod.

// The IDs of a field's describing texts, built only here.
export const helpId = (id: string) => `${id}-help`;
export const readoutId = (id: string) => `${id}-readout`;
const errorId = (id: string) => `${id}-error`;

// The mark for a value the visitor has not confirmed (a default, or a value
// the AI helper assumed): a dot to see, "please check" to hear.
export function Dot() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-2 shrink-0 rounded-full bg-warning-ink align-middle"
    />
  );
}

export function Unconfirmed() {
  return (
    <>
      <Dot />
      <span className="sr-only">please check</span>
    </>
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
  span?: string; // its columns in a six-column grid (the workload line)
  // The control carries its own whitespace (a 44 px range), so drop the
  // spacing around it instead of pulling it into its neighbours.
  flush?: boolean;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { id, label, inferred, help, readout, error, wide, flush, aside } =
    props;
  const span = props.span ?? "xl:col-span-2";
  // Label, control, and messages sit on the parent grid's rows (subgrid), so
  // two fields side by side keep their controls level when one label wraps.
  return (
    <div
      className={`row-span-3 grid grid-rows-subgrid gap-y-0 ${wide ? "sm:col-span-2" : ""} ${span}`}
    >
      <div
        className={`flex items-start justify-between gap-2 ${flush ? "" : "mb-1.5"}`}
      >
        <label
          htmlFor={id}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-name tracking-name"
        >
          {label}
          {inferred && <Unconfirmed />}
        </label>
        {aside}
      </div>
      {props.children}
      <div
        className={`flex flex-col gap-1 text-[15px] empty:hidden ${flush ? "" : "pt-1.5"}`}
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
        className="flex min-h-11 items-center gap-3 text-sm font-name tracking-name has-disabled:text-muted"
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
        {inferred && <Unconfirmed />}
      </label>
      {help && (
        <p id={helpId(id)} className="text-[15px] text-muted">
          {help}
        </p>
      )}
    </div>
  );
}
