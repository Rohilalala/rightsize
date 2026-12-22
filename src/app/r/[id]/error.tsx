"use client";

import { SiteHeader } from "@/components/SiteHeader";

// Shown when the report cannot be read (the database failed). The error
// itself is never shown: in production it carries only a digest.
export default function ReportError({ retry }: { retry: () => void }) {
  return (
    <>
      <SiteHeader name="Rightsize" />
      <main className="mx-auto w-full max-w-[1760px] px-12 max-lg:px-6 pt-8 pb-12 max-[480px]:px-4 sm:pt-12 sm:pb-16">
        <h1 className="text-[clamp(2.25rem,5vw,4.5rem)]/[1.02] font-semibold tracking-[-0.045em]">
          This report could not be loaded
        </h1>
        <p className="mt-3 text-muted">
          Something went wrong on our side. The link is still valid, so try
          again in a moment.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-8 min-h-11 rounded-full bg-action px-6 text-center font-name tracking-name text-on-action transition-[color,background-color] duration-150 hover:bg-action-hover motion-reduce:transition-none"
        >
          Try again
        </button>
      </main>
    </>
  );
}
