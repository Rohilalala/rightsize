import type { Metadata } from "next";
import { Calculator } from "@/components/form/Calculator";
import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-20";
import {
  CTA,
  CTA_NOTE,
  FAQ,
  HEADLINE,
  MOCKED_NOTE,
  QUOTES,
  STEPS,
  SUBHEADLINE,
  TITLE,
} from "./landing";

const models = modelChoices(snapshot);

const REPO = "https://github.com/Rohilalala/rightsize/blob/main";

// The root layout's metadataBase makes the relative og:url absolute.
export const metadata: Metadata = {
  title: TITLE,
  description: SUBHEADLINE,
  openGraph: {
    title: HEADLINE,
    description: SUBHEADLINE,
    url: "/",
    siteName: "Rightsize",
    type: "website",
  },
  twitter: { card: "summary", title: HEADLINE, description: SUBHEADLINE },
};

const h2 = "text-lg font-semibold";
const card = "rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4";
const footLink =
  "inline-flex min-h-11 items-center underline underline-offset-2";

export default function Home() {
  return (
    <>
      <main className="mx-auto w-full max-w-[760px] px-6 py-12 max-[480px]:px-4 sm:py-16">
        <h1 className="text-[28px]/[34px] font-semibold tracking-tight text-balance sm:text-[36px]/[40px]">
          {HEADLINE}
        </h1>
        <p className="mt-3 text-muted">{SUBHEADLINE}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href="#workload"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-center font-medium text-white transition-[color,background-color] duration-150 hover:bg-accent-hover motion-reduce:transition-none"
          >
            {CTA}
          </a>
          <p className="text-sm text-muted">{CTA_NOTE}</p>
        </div>

        <div id="workload" className="mt-8 scroll-mt-6">
          <Calculator models={models} />
        </div>

        <section aria-labelledby="how" className="mt-16">
          <h2 id="how" className={h2}>
            How it works
          </h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className={card}>
                <h3 className="font-medium">
                  <span className="font-mono text-muted tabular-nums">
                    {i + 1}
                  </span>{" "}
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="quotes" className="mt-16">
          <h2 id="quotes" className={`${h2} flex flex-wrap items-center gap-3`}>
            Testimonials{" "}
            <span className="rounded-full bg-warning-tint px-3 py-0.5 text-center text-xs font-medium uppercase tracking-wider text-warning-ink">
              Mocked
            </span>
          </h2>
          <p className="mt-1 text-sm text-muted">{MOCKED_NOTE}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {QUOTES.map((q) => (
              <figure
                key={q.who}
                className="rounded-xl border border-dashed border-control bg-surface p-6 max-[480px]:p-4"
              >
                <blockquote>
                  <p>“{q.text}”</p>
                </blockquote>
                <figcaption className="mt-3 text-sm text-muted">
                  {q.who}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section aria-labelledby="faq" className="mt-16">
          <h2 id="faq" className={h2}>
            Questions
          </h2>
          <div className="mt-4 divide-y divide-hairline rounded-xl border border-hairline bg-surface px-6 max-[480px]:px-4">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary className="cursor-pointer py-3 font-medium">
                  {f.q}
                </summary>
                <div className="flex flex-col gap-3 pb-5 text-sm/6">
                  {f.a.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="mx-auto w-full max-w-[760px] px-6 pb-12 text-[13px] text-muted max-[480px]:px-4">
        <p className="flex flex-wrap items-center gap-x-4">
          <span>Where the numbers come from:</span>
          <a href={`${REPO}/PRICING_SOURCES.md`} className={footLink}>
            PRICING_SOURCES.md
          </a>
          <a href={`${REPO}/MODEL_TIERS.md`} className={footLink}>
            MODEL_TIERS.md
          </a>
        </p>
      </footer>
    </>
  );
}
