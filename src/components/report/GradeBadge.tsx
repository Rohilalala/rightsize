import type { Grade, Letter } from "@/engine";

// The dial's lit segments, by letter: teal for A–B, amber for C, alert below.
const LIT: Record<Letter, string> = {
  A: "stroke-teal",
  B: "stroke-teal",
  C: "stroke-amber",
  D: "stroke-danger",
  F: "stroke-danger",
};
const SEGMENTS = 48;

// The grade tile: the heading and score, a segmented dial lit to the score
// with the letter in its middle (ContextMeter's dial: 48 segments in an
// 80-unit box), and the verdict sentence. The dial is decorative; the
// sr-only text carries it.
export function GradeBadge(props: {
  grade: Grade;
  verdict: string;
  idPrefix: string;
}) {
  const { letter, score } = props.grade;
  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <h2
          id={`${props.idPrefix}-grade`}
          className="text-xs font-medium uppercase tracking-wider text-muted"
        >
          LLM spend grade
        </h2>
        <p className="mt-1 font-mono text-[28px]/[34px] tracking-figure tabular-nums">
          <span className="sr-only">
            Grade {letter}, {score} out of 100
          </span>
          <span aria-hidden="true">
            {score} <span className="text-muted">/ 100</span>
          </span>
        </p>
      </div>
      <div
        aria-hidden="true"
        className="relative mx-auto my-auto grid size-36 shrink-0 place-items-center sm:size-44"
      >
        <svg
          viewBox="0 0 80 80"
          aria-hidden="true"
          className="absolute inset-0 size-full"
        >
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <line
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed segments
              key={i}
              x1="40"
              y1="3"
              x2="40"
              y2="12"
              strokeWidth={138 / SEGMENTS}
              strokeLinecap="round"
              transform={`rotate(${(360 * i) / SEGMENTS} 40 40)`}
              // Lit like the meter: a segment whose middle the score passes.
              className={
                (i + 0.5) / SEGMENTS < score / 100
                  ? LIT[letter]
                  : "stroke-hairline"
              }
            />
          ))}
        </svg>
        <span className="text-[56px]/none font-semibold tracking-figure sm:text-[72px]/none">
          {letter}
        </span>
      </div>
      <p>{props.verdict}</p>
    </div>
  );
}
