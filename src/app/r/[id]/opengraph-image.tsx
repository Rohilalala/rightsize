import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { OgCard } from "@/components/share/OgCard";
import {
  imageAlt,
  type ShareSummary,
  shareSummary,
  siteUrl,
} from "@/components/share/summary";
import { loadReport } from "./load";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Only a rendered card carries this; the 404 and error responses keep Next's
// own headers. A day at the CDN, then a week of serving stale while it
// refreshes, so a change to the card reaches shares within a day.
const SUCCESS_CACHE =
  "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800";

// Read through the page's cached loader (load.ts): it shares the page's
// lifetimes, and the page's own render reads the database once. A database
// error is thrown and not cached, so the next request tries again instead of
// serving a broken image.
// ponytail: the rendered PNG is held by Next's ISR cache for this route (the
// first request renders it, later ones are cache hits) and by CDNs for a day
// via SUCCESS_CACHE; each new build renders a card once more on first request.
async function summaryFor(id: string): Promise<ShareSummary | null> {
  const report = await loadReport(id);
  return report && shareSummary(report.result);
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
  return new ImageResponse(<OgCard summary={summary} host={host} />, {
    ...size,
    headers: { "cache-control": SUCCESS_CACHE },
  });
}
