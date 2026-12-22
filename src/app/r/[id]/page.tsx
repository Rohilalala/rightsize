import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CursorGlow } from "@/components/motion/CursorGlow";
import { DepthDial } from "@/components/motion/DepthDial";
import { RiseIn } from "@/components/RiseIn";
import { LeadForm } from "@/components/report/LeadForm";
import { Report } from "@/components/report/Report";
import { leadFormFor, modelNamesFrom } from "@/components/report/view";
import { SiteHeader } from "@/components/SiteHeader";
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
// <Suspense>. `false` opts this route out of instant validation entirely:
// the navigation check that would report that ("URL data outside of
// Suspense") and Cache Components' static-shell check (instant.md, "Disabling
// instant" and "Disabling static shell validation"). ensureStatic's
// "navigation" is a separate check and still flags request-time work in dev
// (ensureStatic.md).
export const instant = false;

// Required with "navigation": one sample ID to build. It is not a valid report
// ID, so the build renders the 404 without a database.
export async function generateStaticParams() {
  return [{ id: "_" }];
}

// MEETING_URL becomes the "Pick a time for the call" link, so only an
// http(s) URL is used; anything else means the call request is only stored,
// for a person at Meterline to follow up (CALL_SAVED in leadOutcome.ts).
function meetingUrl(): string | null {
  try {
    const url = new URL(process.env.MEETING_URL ?? "");
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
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
  // The same decision Report uses for its lead links (leadFormFor).
  const lead = leadFormFor(report.result);
  // The header's menu: every target carries the report's prefix (two report
  // pages can be alive in one document); "Save" is the lead form's section.
  const sections = [
    { href: `#${idPrefix}-grade`, label: "Summary" },
    { href: `#${idPrefix}-waterfall`, label: "Cost" },
    { href: `#${idPrefix}-lines`, label: "Lines" },
    { href: `#${idPrefix}-save`, label: "Save" },
    { href: `#${idPrefix}-share`, label: "Share" },
  ];
  return (
    <>
      <SiteHeader name="Rightsize" links={sections} />
      <main className="relative isolate overflow-clip mx-auto w-full max-w-[1760px] px-12 max-lg:px-6 pt-8 pb-12 max-[480px]:px-4 sm:pt-12 sm:pb-16">
        <DepthDial className="-top-56 -right-12 size-[620px] max-lg:size-[360px]" />
        <div className="sink mb-8 [--depth:120px]">
          <h1 className="headline text-[clamp(2.25rem,5vw,4.5rem)]/[1.02] font-semibold tracking-[-0.045em]">
            Your LLM spend report
          </h1>
        </div>
        <div className="over">
          <Report
            result={report.result}
            workload={report.workload}
            modelNames={modelNames}
            idPrefix={idPrefix}
          />
        </div>
        {/* After the results, so they always show first and the form never
          gates them; its id `${idPrefix}-save` is the target of the report's
          two lead links. Server-rendered into the page's HTML like the rest. */}
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
          <div className="arrive [--from:90px]">
            <LeadForm
              reportId={id}
              variant={lead.variant}
              offerCall={lead.offerCall}
              meetingUrl={meetingUrl()}
              idPrefix={idPrefix}
            />
          </div>
          <div className="arrive [--from:240px]">
            <ShareBar
              url={reportUrl(id)}
              text={shareText(report.result)}
              idPrefix={idPrefix}
            />
          </div>
        </div>
      </main>
      <RiseIn />
      <CursorGlow />
    </>
  );
}
