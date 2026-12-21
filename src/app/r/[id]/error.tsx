"use client";

import { SiteHeader } from "@/components/SiteHeader";

// Shown when the report cannot be read (the database failed). The error
// itself is never shown: in production it carries only a digest.
export default function ReportError({ retry }: { retry: () => void }) {
  return (
    <>
      <SiteHeader name="Rightsize" />
      <main className="mx-auto w-full max-w-[760px] px-6 pt-8 pb-12 max-[480px]:px-4 sm:pt-12 sm:pb-16">
        <h1 className="text-[28px]/[34px] font-semibold tracking-tight sm:text-[36px]/[40px]">
          This report could not be loaded
        </h1>
        <p className="mt-3 text-muted">
          Something went wrong on our side. The link is still valid, so try
          again in a moment.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-8 min-h-11 rounded-full bg-accent px-6 text-center font-name tracking-name text-on-accent transition-[color,background-color] duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          Try again
        </button>
      </main>
    </>
  );
}
