import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Report } from "@/components/report/Report";
import { modelNamesFrom } from "@/components/report/view";
import { ShareBar } from "@/components/share/ShareBar";
import { reportMetadata, shareText, siteUrl } from "@/components/share/summary";
import { engineData } from "@/data";
import { loadReport } from "./load";

const modelNames = modelNamesFrom(engineData.snapshot);

// The whole page is static output, made on the first request for an ID and
// then served from Next's page cache (ensureStatic.md, "navigation"). The first
// request waits for it instead of getting a shell that streams the report: a
// streamed report is sent twice in the payload, and a 404 or 500 status is only
// possible before streaming starts (streaming.md, "Status codes").
export const ensureStatic = "navigation";
// A navigation here blocks by design (above), reading `params` outside any
// <Suspense>. This turns off only the dev check that reports that ("URL data
// outside of Suspense"); "navigation" keeps its own static-output check
// (instant.md, ensureStatic.md).
export const instant = false;

// Required with "navigation": one sample ID to build. It is not a valid report
// ID, so the build renders the 404 without a database.
export async function generateStaticParams() {
  return [{ id: "_" }];
}

// The report's public address: canonical URL, og:url, and the share links.
function reportUrl(id: string): string {
  return new URL(`/r/${id}`, siteUrl(process.env.NEXT_PUBLIC_SITE_URL)).href;
}

// Built from the grade and totals only (summary.ts); opengraph-image.tsx adds
// the image tags. A missing ID is the 404 here too, and a database error
// throws (a 500), so metadata never answers for a report the page cannot show.
export async function generateMetadata({
  params,
}: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) notFound();
  return reportMetadata(report.result, reportUrl(id));
}

export default async function ReportPage({ params }: PageProps<"/r/[id]">) {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) notFound();
  // Unique per report: Next can keep two report pages alive at once.
  const idPrefix = `report-${id}`;
  return (
    <main className="mx-auto w-full max-w-[760px] px-6 py-12 max-[480px]:px-4 sm:py-16">
      <h1 className="mb-8 text-[28px]/[34px] font-semibold tracking-tight sm:text-[36px]/[40px]">
        Your LLM spend report
      </h1>
      <Report
        result={report.result}
        workload={report.workload}
        modelNames={modelNames}
        idPrefix={idPrefix}
      />
      <div className="mt-12">
        <ShareBar
          url={reportUrl(id)}
          text={shareText(report.result)}
          idPrefix={idPrefix}
        />
      </div>
    </main>
  );
}
