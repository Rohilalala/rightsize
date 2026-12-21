import Link from "next/link";

// The app's mark: a ring of 12 segments, nine lit (the grade dial's shape,
// and app/icon.svg's). Decorative; the name beside it is the link's text.
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      {Array.from({ length: 12 }, (_, i) => (
        <line
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed segments
          key={i}
          x1="16"
          y1="3"
          x2="16"
          y2="8.5"
          strokeWidth="2.6"
          strokeLinecap="round"
          transform={`rotate(${i * 30} 16 16)`}
          className={i < 9 ? "stroke-accent" : "stroke-hairline"}
        />
      ))}
    </svg>
  );
}

export interface SectionLink {
  href: string; // "#id" on the same page
  label: string;
}

// The sticky header on every page: the mark and name, linking home, and a
// pill of in-page links when the page has sections. Plain anchors that work
// without JavaScript, and nothing per visitor, so it is part of the cached
// HTML. The home link never prefetches: on a report it is always in view,
// and the home page's prefetch is meant to start only when "Grade your own
// LLM bill" scrolls into view (e2e/lead-form.spec.ts).
export function SiteHeader(props: { name: string; links?: SectionLink[] }) {
  return (
    <header className="sticky top-0 z-20 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[760px] items-center justify-between gap-3 px-6 py-3 max-[480px]:px-4">
        <Link
          href="/"
          prefetch={false}
          className="-ml-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2 text-[15px] font-name tracking-name"
        >
          <Mark className="size-6" />
          {/* Hidden from sight, not from screen readers, where the menu
              needs the row. */}
          <span className={props.links ? "max-[440px]:sr-only" : undefined}>
            {props.name}
          </span>
        </Link>
        {props.links && (
          <nav aria-label="Sections" className="min-w-0">
            {/* Fits one row from 375 px. Narrower, it scrolls sideways
                inside itself, its right edge faded to show there is more. */}
            <ul className="flex overflow-x-auto rounded-full bg-surface p-1 shadow-surface [scrollbar-width:none] max-[374px]:pr-6 max-[374px]:[mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]">
              {props.links.map((l) => (
                <li key={l.href} className="shrink-0">
                  <a
                    href={l.href}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-center text-[13px] font-name tracking-name text-muted transition-[color,background-color] duration-150 hover:bg-ink/7 hover:text-ink motion-reduce:transition-none max-[400px]:px-2.5"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
