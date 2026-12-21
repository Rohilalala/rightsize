import Link from "next/link";
import { CopyLink } from "./CopyLink";
import { shareLinks } from "./summary";

const outlined =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-accent bg-surface px-5 font-medium text-accent transition-[color,background-color] duration-150 hover:bg-accent-tint motion-reduce:transition-none";

// Share controls for a report page. Everything but the copy button is plain
// HTML, so posting works without JavaScript. `idPrefix` keeps the heading's
// ID unique when Next keeps two report pages alive.
export function ShareBar(props: {
  url: string;
  text: string;
  idPrefix: string;
}) {
  const { x, linkedin } = shareLinks(props.url, props.text);
  const newTab = <span className="sr-only"> (opens in a new tab)</span>;
  return (
    <div className="flex flex-col gap-4">
      <section
        aria-labelledby={`${props.idPrefix}-share`}
        className="rounded-xl border border-hairline bg-surface p-6 max-[480px]:p-4"
      >
        <h2
          id={`${props.idPrefix}-share`}
          className="text-xs font-medium uppercase tracking-wider text-muted"
        >
          Share this report
        </h2>
        <CopyLink url={props.url} />
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:gap-3">
          <a
            href={x}
            target="_blank"
            rel="noopener noreferrer"
            className={outlined}
          >
            Post on X{newTab}
          </a>
          <a
            href={linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className={outlined}
          >
            Share on LinkedIn{newTab}
          </a>
        </div>
        <p className="mt-4 text-[13px] text-muted">
          This link shows models, volumes and savings. It never shows an email
          or company name.
        </p>
      </section>
      {/* For a visitor who came from someone else's shared link. */}
      <p className="mt-2">
        Describe your workload and get a graded report like this one.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-6 text-lg font-medium text-white transition-[color,background-color] duration-150 hover:bg-accent-hover motion-reduce:transition-none sm:self-start"
      >
        Grade your own LLM bill
      </Link>
    </div>
  );
}
