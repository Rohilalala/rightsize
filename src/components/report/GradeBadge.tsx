import type { Grade, Letter } from "@/engine";

const BADGE: Record<Letter, string> = {
  A: "bg-accent text-white",
  B: "bg-accent text-white",
  C: "border border-warning-ink bg-warning-tint text-warning-ink",
  D: "bg-danger text-white",
  F: "bg-danger text-white",
};

// The grade header: letter badge, score, and the verdict sentence.
export function GradeBadge(props: {
  grade: Grade;
  verdict: string;
  idPrefix: string;
}) {
  const { letter, score } = props.grade;
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-4 sm:gap-x-6">
      <div
        aria-hidden="true"
        className={`grid size-[72px] place-items-center rounded-2xl text-center text-[44px]/none font-extrabold sm:row-span-2 sm:size-24 sm:text-[60px]/none ${BADGE[letter]}`}
      >
        {letter}
      </div>
      <div>
        <h2
          id={`${props.idPrefix}-grade`}
          className="text-xs font-medium uppercase tracking-wider text-muted"
        >
          LLM spend grade
        </h2>
        <p className="mt-1 font-mono text-[28px]/[34px] tabular-nums">
          <span className="sr-only">
            Grade {letter}, {score} out of 100
          </span>
          <span aria-hidden="true">
            {score} <span className="text-muted">/ 100</span>
          </span>
        </p>
      </div>
      <p className="col-span-2 sm:col-span-1 sm:col-start-2">{props.verdict}</p>
    </div>
  );
}
