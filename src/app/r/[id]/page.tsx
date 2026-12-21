import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Report } from "@/components/report/Report";
import { modelNamesFrom } from "@/components/report/view";
import { engineData } from "@/data";
import { getReport } from "@/server/reports";

const modelNames = modelNamesFrom(engineData.snapshot);

// Placeholder metadata; a later task replaces it with per-report tags.
export const metadata: Metadata = {
  title: "LLM spend report | Rightsize",
  robots: { index: false, follow: true },
};

// The whole page is static output, made on the first request for an ID and
// then served from Next's page cache (ensureStatic.md, "navigation"). The first
// request waits for it instead of getting a shell that streams the report: a
// streamed report is sent twice in the payload, and a 404 or 500 status is only
// possible before streaming starts (streaming.md, "Status codes").
export const ensureStatic = "navigation";

// Required with "navigation": one sample ID to build. It is not a valid report
// ID, so the build renders the 404 without a database.
export async function generateStaticParams() {
  return [{ id: "_" }];
}

// A stored report never changes, so it gets the longest preset ("max": served
// for 30 days, then re-read in the background). A missing ID's 404 is fresh
// for one second, so a report saved under that ID later appears once one
// request has refreshed it; "navigation" refuses anything shorter (stale under
// 30 s, expire under 5 minutes). A database error throws: errors are never
// cached and reach error.tsx as a 500.
async function load(id: string) {
  "use cache";
  const report = await getReport(id);
  if (report) cacheLife("max");
  else cacheLife({ stale: 30, revalidate: 1, expire: 300 });
  return report;
}

export default async function ReportPage({ params }: PageProps<"/r/[id]">) {
  const { id } = await params;
  const report = await load(id);
  if (!report) notFound();
  return (
    <main className="mx-auto w-full max-w-[760px] px-6 py-12 max-[480px]:px-4 sm:py-16">
      <h1 className="mb-8 text-[28px]/[34px] font-semibold tracking-tight sm:text-[36px]/[40px]">
        Your LLM spend report
      </h1>
      <Report
        result={report.result}
        workload={report.workload}
        modelNames={modelNames}
      />
      <section
        aria-labelledby="own-report"
        className="mt-12 border-t border-hairline pt-8"
      >
        <h2 id="own-report" className="text-lg font-semibold">
          What does your own setup cost?
        </h2>
        <p className="mt-2 text-muted">
          Describe your workload and get a graded report like this one.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 font-medium text-white transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          Grade your own LLM bill
        </Link>
      </section>
    </main>
  );
}
