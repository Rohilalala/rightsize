// The text-field class shared by the form and the share bar. A leaf module
// with no imports, so a client component can use it without pulling the
// workload schema and zod into its bundle.
export const control =
  "min-h-11 w-full rounded-lg border border-control bg-surface px-3 text-base placeholder:text-muted aria-invalid:border-2 aria-invalid:border-danger";
