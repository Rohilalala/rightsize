import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { OgCard } from "@/components/share/OgCard";
import {
  imageAlt,
  type ShareSummary,
  shareSummary,
  siteUrl,
} from "@/components/share/summary";
import { getReport } from "@/server/reports";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// A stored report never changes, so its summary is cached under the longest
// built-in profile. An unknown ID is cached briefly. A database error is
// thrown, and `use cache` stores no entry for a failed call, so the next
// request tries again instead of serving a broken image.
// ponytail: caches the summary, not the PNG, so each request still renders the
// image; cache the rendered bytes here if rendering shows up in load.
async function summaryFor(id: string): Promise<ShareSummary | null> {
  "use cache";
  const report = await getReport(id);
  if (!report) {
    cacheLife("minutes");
    return null;
  }
  cacheLife("max");
  return shareSummary(report.result);
}

// One image per report, with alt text from its numbers. No report, no image:
// the page gets no og:image and the image URL answers 404. `next build` calls
// this with no `id` (for the static params Next generates from it); getReport
// returns null for a non-ID before touching the database, so the build needs
// none.
export async function generateImageMetadata({
  params,
}: {
  params: { id: string };
}) {
  const summary = await summaryFor(params.id);
  return summary
    ? [{ id: "card", alt: imageAlt(summary), size, contentType }]
    : [];
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const summary = await summaryFor((await params).id);
  if (!summary) notFound();
  const host = siteUrl(process.env.NEXT_PUBLIC_SITE_URL).host;
  return new ImageResponse(<OgCard summary={summary} host={host} />, size);
}
