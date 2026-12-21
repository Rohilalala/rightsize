import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

// The one not-found page: a missing or malformed report ID, and any URL the
// app has no route for (the only links people share here are report links).
export default function NotFound() {
  return (
    <>
      <SiteHeader name="Rightsize" />
      <main className="mx-auto w-full max-w-[760px] px-6 pt-8 pb-12 max-[480px]:px-4 sm:pt-12 sm:pb-16">
        <h1 className="text-[28px]/[34px] font-semibold tracking-tight sm:text-[36px]/[40px]">
          We cannot find that page
        </h1>
        <p className="mt-3 text-muted">
          The link may be mistyped or incomplete.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 text-center font-name tracking-name text-on-accent transition-[color,background-color] duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          Grade your own LLM bill
        </Link>
      </main>
    </>
  );
}
