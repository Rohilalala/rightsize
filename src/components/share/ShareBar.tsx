import Link from "next/link";
import { secondary } from "@/components/control";
import { CopyLink } from "./CopyLink";
import { shareLinks } from "./summary";

const outlined = `inline-flex min-h-11 items-center justify-center rounded-full px-5 text-center font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none ${secondary}`;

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
        data-rise=""
        className="rounded-surface bg-surface p-6 shadow-surface max-[480px]:p-4"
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
          This link shows everything entered for the workload, labels included,
          and the results. It never shows the email, company or role from the
          form above.
        </p>
      </section>
      {/* For a visitor who came from someone else's shared link. */}
      <p className="mt-2">
        Describe your workload and get a graded report like this one.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-full px-6 text-center text-lg font-name tracking-name transition-[color,background-color] duration-150 motion-reduce:transition-none sm:self-start bg-accent text-on-accent hover:bg-accent-hover"
      >
        Grade your own LLM bill
      </Link>
    </div>
  );
}
