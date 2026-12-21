import type { Metadata } from "next";
import { Bento } from "@/components/Bento";
import { Calculator } from "@/components/form/Calculator";
import { modelChoices } from "@/components/form/draft";
import { RiseIn } from "@/components/RiseIn";
import { SiteHeader } from "@/components/SiteHeader";
import { snapshot } from "@/data/snapshots/2026-12-20";
import {
  CTA,
  CTA_NOTE,
  FAQ,
  FOOTER,
  HEADINGS,
  HEADLINE,
  MENU,
  MOCKED,
  MOCKED_NOTE,
  QUOTES,
  SITE_NAME,
  STEP,
  STEPS,
  SUBHEADLINE,
  TITLE,
} from "./landing";

const models = modelChoices(snapshot);

// The root layout's metadataBase makes the relative og:url absolute.
export const metadata: Metadata = {
  title: TITLE,
  description: SUBHEADLINE,
  openGraph: {
    title: HEADLINE,
    description: SUBHEADLINE,
    url: "/",
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: { card: "summary", title: HEADLINE, description: SUBHEADLINE },
};

const h2 = "text-lg font-semibold tracking-name";
const card = "rounded-surface bg-surface p-6 shadow-surface max-[480px]:p-4";
const footLink =
  "inline-flex min-h-11 items-center underline underline-offset-2";
// The header's menu, in page order; the footer holds the sources.
const sections = [
  { href: "#workload", label: MENU.grade },
  { href: "#how", label: MENU.how },
  { href: "#faq", label: MENU.faq },
  { href: "#sources", label: MENU.sources },
];

export default function Home() {
  return (
    <>
      <SiteHeader name={SITE_NAME} links={sections} />
      <main className="mx-auto w-full max-w-[760px] px-6 pt-8 pb-12 max-[480px]:px-4 sm:pt-12 sm:pb-16">
        <h1 className="text-[28px]/[34px] font-semibold tracking-tight text-balance sm:text-[36px]/[40px]">
          {HEADLINE}
        </h1>
        <p className="mt-3 text-muted">{SUBHEADLINE}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href="#workload"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 text-center font-name tracking-name text-on-accent transition-[color,background-color] duration-150 hover:bg-accent-hover motion-reduce:transition-none"
          >
            {CTA}
          </a>
          <p className="text-sm text-muted">{CTA_NOTE}</p>
        </div>

        {/* The workload step: a card holding the form's rows. Step 2 is the
            report, reached by Calculate; the two segments show where the
            visitor is (decorative: the label says it). */}
        {/* Not a rise-in block: it is on the first screen and must never
            wait for a script. */}
        <section
          id="workload"
          aria-labelledby="workload-step"
          className={`mt-10 ${card}`}
        >
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              {STEP.label}
            </p>
            <div aria-hidden="true" className="flex w-20 gap-1">
              <span className="h-1 flex-1 rounded-full bg-accent" />
              <span className="h-1 flex-1 rounded-full bg-hairline" />
            </div>
          </div>
          <h2 id="workload-step" className={`mt-2 ${h2}`}>
            {STEP.title}
          </h2>
          <p className="mt-1 text-sm text-muted">{STEP.help}</p>
          <div className="mt-5">
            <Calculator models={models} />
          </div>
        </section>

        <section aria-labelledby="how" className="mt-16">
          <h2 id="how" className={h2}>
            {HEADINGS.how}
          </h2>
          {/* MagicBento tiles: the number as the label, then the title (an
              h3) and the body, never clamped. 300 px rows hold the longest
              body at every width: the narrowest three-column tile is 150 px
              (a 474 px grid); below 412 px the grid is one column and tiles
              take their content's height. */}
          <div className="mt-4">
            <Bento
              columns={3}
              rowHeight={300}
              textAutoHide={false}
              items={STEPS.map((s, i) => ({
                id: s.title,
                label: String(i + 1),
                title: s.title,
                description: s.body,
              }))}
            />
          </div>
        </section>

        <section aria-labelledby="quotes" className="mt-16">
          <h2 id="quotes" className={`${h2} flex flex-wrap items-center gap-3`}>
            {HEADINGS.quotes}{" "}
            <span className="rounded-full bg-warning-tint px-3 py-0.5 text-center text-xs font-medium uppercase tracking-wider text-warning-ink">
              {MOCKED}
            </span>
          </h2>
          <p className="mt-1 text-sm text-muted">{MOCKED_NOTE}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {QUOTES.map((q) => (
              <figure
                key={q.who}
                data-rise=""
                className="rounded-surface border border-dashed border-control bg-surface p-6 max-[480px]:p-4"
              >
                <blockquote>
                  <p>{q.text}</p>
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
            {HEADINGS.faq}
          </h2>
          <div
            className={`mt-4 divide-y divide-hairline py-1.5 ${card} max-[480px]:py-1.5`}
          >
            {FAQ.map((f) => (
              <details key={f.q} data-rise="">
                <summary className="cursor-pointer py-3 font-name tracking-name">
                  {f.q}
                </summary>
                <div className="flex flex-col gap-3 pb-5 text-sm/6 text-muted">
                  {f.a.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer
        id="sources"
        className="mx-auto w-full max-w-[760px] px-6 pb-12 text-[13px] text-muted max-[480px]:px-4"
      >
        <p className="flex flex-wrap items-center gap-x-4">
          <span>{FOOTER.lead}</span>
          {FOOTER.links.map((l) => (
            <a key={l.href} href={l.href} className={footLink}>
              {l.text}
            </a>
          ))}
        </p>
      </footer>
      <RiseIn />
    </>
  );
}
