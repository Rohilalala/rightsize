import type { Metadata } from "next";
import { formatUsd } from "@/components/report/format";
import { changeComing, savingsLeft } from "@/components/report/view";
import { EFFICIENT_BELOW, type EngineResult, type Letter } from "@/engine";

// The words a shared report shows: on its preview card, in its link preview
// and in a post. Built from the grade and the totals only, never from line
// labels, IDs or model names, which the user typed or chose.

export interface ShareSummary {
  letter: Letter;
  score: number;
  headline: string;
  sub: string;
  standing: "savings" | "nearly" | "efficient" | "small";
}

export function shareSummary(result: EngineResult): ShareSummary {
  const { letter, score } = result.grade;
  const { current, optimised, monthlySavings, annualSavings } = result.totals;
  const year = formatUsd(annualSavings);
  const today = `${formatUsd(current)}/month today`;
  const worthActing = monthlySavings >= EFFICIENT_BELOW;
  // The page's own question: is a model it runs ending or getting dearer?
  const coming = changeComing(result) !== null;
  if (letter === "A")
    return worthActing
      ? {
          letter,
          score,
          standing: "nearly",
          headline: `${year} a year still to save`,
          sub: `Nearly efficient · ${today}`,
        }
      : {
          letter,
          score,
          standing: "efficient",
          // Not "efficient" while a change is coming.
          headline: coming
            ? savingsLeft(result)
              ? "Little to save today"
              : "Nothing to save today"
            : "Already efficient",
          sub: `${year} a year left to save · ${today}`,
        };
  return worthActing
    ? {
        letter,
        score,
        standing: "savings",
        headline: `${year} a year could be saved`,
        sub: `Now ${formatUsd(current)}/month · could be ${formatUsd(optimised)}/month`,
      }
    : {
        letter,
        score,
        standing: "small",
        headline: coming
          ? `Small savings: ${year} a year`
          : `${year} a year at stake`,
        sub: `${coming ? "A change is coming" : "Inefficient, but not worth fixing yet"} · ${today}`,
      };
}

// The card's image is not set here: the opengraph-image file next to the
// page adds og:image, and Next fills twitter:image from it.
export function reportMetadata(result: EngineResult, url: string): Metadata {
  const s = shareSummary(result);
  const title = `Grade ${s.letter}: ${s.headline} | Rightsize`;
  const description = `${s.sub}. See the math and grade your own LLM bill.`;
  return {
    title,
    description,
    openGraph: {
      type: "website",
      url,
      siteName: "Rightsize",
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
    alternates: { canonical: url },
    // A report is one person's numbers: they chose to share a link, not to
    // be indexed. Public but unlisted; links out of it may still be followed.
    robots: { index: false, follow: true },
  };
}

const article = (l: Letter) => (l === "A" || l === "F" ? "an" : "a");

export function shareText(result: EngineResult): string {
  const s = shareSummary(result);
  const year = formatUsd(result.totals.annualSavings);
  const got = `My LLM bill got ${article(s.letter)} ${s.letter}`;
  const said = {
    savings: `${got}: ${year} a year could be saved.`,
    nearly: `${got}: nearly efficient, ${year} a year still to save.`,
    efficient: `${got}: ${s.headline.charAt(0).toLowerCase()}${s.headline.slice(1)}.`,
    small:
      changeComing(result) === null
        ? `${got}, but only ${year} a year is at stake.`
        : `${got}: small savings, ${year} a year, and a change is coming.`,
  }[s.standing];
  return `${said} Graded with Rightsize.`;
}

// The preview card's alt text, in words.
export function imageAlt(s: ShareSummary): string {
  return `Rightsize LLM spend report: grade ${s.letter}, ${s.score} out of 100. ${s.headline}. ${s.sub.replaceAll(" · ", ", ")}.`;
}

const q = encodeURIComponent;

export function shareLinks(
  url: string,
  text: string,
): { x: string; linkedin: string } {
  return {
    // X's documented Web Intent; x.com serves the same intent.
    x: `https://twitter.com/intent/tweet?text=${q(text)}&url=${q(url)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${q(url)}`,
  };
}

// NEXT_PUBLIC_SITE_URL when it is an absolute http(s) URL; else Vercel's
// production host (VERCEL_PROJECT_PRODUCTION_URL, the fallback Next itself
// would use for social images); else the local dev origin. Server code only:
// the Vercel variable is not sent to the browser.
export function siteUrl(raw: string | undefined): URL {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  for (const candidate of [raw, vercel && `https://${vercel}`]) {
    try {
      const u = new URL(candidate ?? "");
      if (u.protocol === "https:" || u.protocol === "http:") return u;
    } catch {}
  }
  return new URL("http://localhost:3000");
}
