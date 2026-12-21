import { cacheLife } from "next/cache";
import { getReport } from "@/server/reports";

// The one reader of a report for this route: the page, its generateMetadata,
// and the preview image (whose generateImageMetadata also runs while the page
// renders) all call it, and `use cache` shares the call, so one render reads
// the database once.
// A stored report never changes, so it gets the longest preset ("max": served
// for 30 days, then re-read in the background). A missing ID is fresh for a
// minute; the page's "navigation" refuses anything shorter than stale 30 s and
// expire 5 minutes. A new report never meets that cached miss: its ID is made
// at insert and first revealed in createReport's answer, so no one can ask
// for it before it exists. A database error throws: `use cache` stores no
// entry for a failed call, so the next request tries again.
export async function loadReport(id: string) {
  "use cache";
  const report = await getReport(id);
  if (report) cacheLife("max");
  else cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  return report;
}
