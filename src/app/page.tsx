import type { Metadata } from "next";
import { Bento } from "@/components/Bento";
import { Calculator } from "@/components/form/Calculator";
import { modelChoices } from "@/components/form/draft";
import { FillProvider } from "@/components/form/fill";
import { HeroDemo } from "@/components/home/HeroDemo";
import { PromptBox } from "@/components/home/PromptBox";
import { CursorGlow } from "@/components/motion/CursorGlow";
import { DepthDial } from "@/components/motion/DepthDial";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { RiseIn } from "@/components/RiseIn";
import { SiteHeader } from "@/components/SiteHeader";
import { TOKEN_DEFAULTS } from "@/data/defaults";
import { snapshot } from "@/data/snapshots/2026-12-22";
import { DEMO_WORDS, demoSteps, promptExamples } from "./demo";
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
import { PROMPT_WORDS } from "./prompt";

const models = modelChoices(snapshot);
// The prompt box's list: names to read and pick, with today's prices.
const spotModels = models.map(({ id, name, providerLabel, legacy }) => {
  const m = snapshot.models.find((x) => x.id === id);
  const price = m && ([m.inputPerM, m.outputPerM] as [number, number]);
  return { name, providerLabel, legacy, price };
});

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
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: SUBHEADLINE,
  },
};

const h2 =
  "text-[clamp(1.75rem,3.2vw,3rem)]/[1.05] font-semibold tracking-[-0.04em] text-balance";
// A section across the page: its heading on the left, its content on the right.
const split =
  "grid gap-x-12 gap-y-8 border-t border-hairline py-20 max-lg:py-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]";
const footLink =
  "inline-flex min-h-11 items-center underline underline-offset-2";
// The header's menu, in page order; the footer holds the sources.
const sections = [
  { href: "#describe", label: MENU.grade },
  { href: "#how", label: MENU.how },
  { href: "#faq", label: MENU.faq },
  { href: "#sources", label: MENU.sources },
];

export default function Home() {
  return (
    <>
      <SiteHeader name={SITE_NAME} links={sections} />
      <FillProvider>
        <main className="mx-auto w-full max-w-[1760px] px-12 max-lg:px-6 max-[480px]:px-4">
          {/* The first screen: say what this is, then let the visitor write. */}
          <div className="mx-auto flex min-h-[calc(100svh-7rem)] max-w-[960px] flex-col items-center justify-center pt-10 pb-12 text-center max-sm:min-h-0">
            <div className="sink [--depth:160px]">
              <h1 className="headline text-[clamp(2.5rem,5.2vw,5.25rem)]/[1] font-semibold tracking-[-0.05em] text-balance">
                {HEADLINE}
              </h1>
              <p className="mx-auto mt-5 max-w-[62ch] text-lg text-balance text-muted">
                {SUBHEADLINE}
              </p>
            </div>
            <div className="mt-9 w-full">
              <PromptBox
                words={PROMPT_WORDS}
                cta={CTA}
                note={CTA_NOTE}
                examples={promptExamples()}
                sizes={TOKEN_DEFAULTS}
                models={spotModels}
              />
            </div>
          </div>
          <div className="over">
            <HeroDemo steps={demoSteps()} words={DEMO_WORDS} />
          </div>

          {/* The workload step: its words beside the form's rows. Step 1 is
            the box at the top, step 3 the report; the three segments show where the
            visitor is (decorative: the label says it). */}
          {/* Not a rise-in block: it must never wait for a script. */}
          <section
            id="workload"
            aria-labelledby="workload-step"
            className="grid gap-x-12 gap-y-8 py-20 max-lg:py-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
          >
            <div className="self-start lg:sticky lg:top-28">
              <div className="flex items-center gap-4">
                <p className="text-sm font-name tracking-name">{STEP.label}</p>
                <div aria-hidden="true" className="flex w-20 gap-1">
                  <span className="h-1 flex-1 rounded-full bg-ink" />
                  <span className="h-1 flex-1 rounded-full bg-ink" />
                  <span className="h-1 flex-1 rounded-full bg-hairline" />
                </div>
              </div>
              <h2 id="workload-step" className={`mt-4 ${h2}`}>
                {STEP.title}
              </h2>
              <p className="mt-4 max-w-[40ch] text-muted">{STEP.help}</p>
            </div>
            <div className="min-w-0">
              <Calculator models={models} />
            </div>
          </section>

          <section
            aria-labelledby="how"
            className="relative isolate border-t border-hairline py-20 max-lg:py-12"
          >
            <DepthDial
              bleed
              className="-top-24 -right-40 size-[720px] max-lg:size-[420px]"
            />
            <h2 id="how" className={h2}>
              {HEADINGS.how}
            </h2>
            {/* MagicBento tiles: a large number, then the title and the body,
              never clamped. 370 px rows hold the longest body at every
              three-column width; below 720 px the grid is one column and
              tiles take their content's height (app/globals.css). */}
            <div className="depth-tiles mt-10">
              <Bento
                columns={3}
                rowHeight={370}
                items={STEPS.map((s, i) => ({
                  id: s.title,
                  content: (
                    <div className="flex h-full flex-col justify-between gap-4 select-text">
                      <p className="text-3xl/none font-medium tracking-[-0.05em] lg:text-7xl/none xl:text-8xl/none">
                        <RollingNumber
                          value={String(i + 1)}
                          intro="view"
                          className="[--strip-align:start]"
                        />
                      </p>
                      <div>
                        <h3 className="font-name tracking-name lg:text-2xl">
                          {s.title}
                        </h3>
                        <p className="mt-1 text-[15px]/[21px] text-muted lg:mt-2 lg:text-[17px]/[25px]">
                          {s.body}
                        </p>
                      </div>
                    </div>
                  ),
                }))}
              />
            </div>
          </section>

          <section aria-labelledby="quotes" className={split}>
            <div className="depth [--depth:-30px]">
              <h2
                id="quotes"
                className={`${h2} flex flex-wrap items-center gap-3`}
              >
                {HEADINGS.quotes}{" "}
                <span className="rounded-full px-3 py-1 text-center text-xs font-medium tracking-normal text-warning-ink ring-1 ring-inset ring-amber">
                  {MOCKED}
                </span>
              </h2>
              <p className="mt-4 text-muted">{MOCKED_NOTE}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {QUOTES.map((q, i) => (
                <div
                  key={q.who}
                  className={`depth ${i % 2 ? "[--depth:110px]" : "[--depth:35px]"}`}
                >
                  <figure
                    data-rise=""
                    className="rounded-surface shadow-surface p-6 max-[480px]:p-4"
                  >
                    <blockquote className="text-xl/8 tracking-name">
                      <p>{q.text}</p>
                    </blockquote>
                    <figcaption className="mt-3 text-sm text-muted">
                      {q.who}
                    </figcaption>
                  </figure>
                </div>
              ))}
            </div>
          </section>

          <section
            aria-labelledby="faq"
            className={`relative isolate ${split}`}
          >
            <DepthDial
              bleed
              className="-bottom-[30rem] -left-64 size-[720px] max-lg:hidden"
            />
            <h2 id="faq" className={h2}>
              {HEADINGS.faq}
            </h2>
            <div className="-mt-4 divide-y divide-hairline">
              {FAQ.map((f) => (
                <details key={f.q} data-rise="" className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-name tracking-name after:text-2xl after:font-normal after:content-['+'/''] group-open:after:rotate-45 [&::-webkit-details-marker]:hidden">
                    {f.q}
                  </summary>
                  <div className="flex max-w-[75ch] flex-col gap-3 pb-6 text-muted">
                    {f.a.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </section>
        </main>
      </FillProvider>
      <footer
        id="sources"
        className="mx-auto w-full max-w-[1760px] px-12 max-lg:px-6 pb-6 text-[15px] text-muted max-[480px]:px-4"
      >
        <p className="flex flex-wrap items-center gap-x-4 border-t border-hairline pt-6">
          <span>{FOOTER.lead}</span>
          {FOOTER.links.map((l) => (
            <a key={l.href} href={l.href} className={footLink}>
              {l.text}
            </a>
          ))}
        </p>
      </footer>
      <RiseIn />
      <CursorGlow />
    </>
  );
}
