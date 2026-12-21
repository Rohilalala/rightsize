import Link from "next/link";

// The one not-found page: a missing or malformed report ID, and any URL the
// app has no route for (the only links people share here are report links).
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-[760px] px-6 py-12 max-[480px]:px-4 sm:py-16">
      <h1 className="text-[28px]/[34px] font-semibold tracking-tight sm:text-[36px]/[40px]">
        We cannot find that report
      </h1>
      <p className="mt-3 text-muted">
        The link may be mistyped, or the report may have been removed.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 font-medium text-white transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
      >
        Grade your own LLM bill
      </Link>
    </main>
  );
}
