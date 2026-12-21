// Class strings shared by the form, the lead form and the share bar. A leaf
// module with no imports, so a client component can use it without pulling
// the workload schema and zod into its bundle.

// A text field: a well (the page colour) inside its surface.
export const control =
  "min-h-11 w-full rounded-row border border-control bg-well px-3 text-base placeholder:text-muted aria-invalid:border-2 aria-invalid:border-danger";

// The quieter pill beside a primary one: ink at 8% on whatever it sits on.
// Add the size and type classes where it is used.
export const secondary =
  "bg-ink/8 text-ink hover:bg-ink/14 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-ink/8";
