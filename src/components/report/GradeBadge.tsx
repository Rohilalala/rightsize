import { GradeLetter, GradeRing } from "@/components/motion/GradeRing";
import { RollingNumber } from "@/components/motion/RollingNumber";
import type { Grade } from "@/engine";
import { keepDates } from "./dates";
import { INTRO_MS } from "./view";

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
    <div className="grid h-full grid-cols-1 grid-rows-[auto_1fr_auto] gap-4 xl:grid-cols-[1fr_auto] xl:grid-rows-[auto_1fr] xl:gap-x-8">
      <div>
        <h2
          id={`${props.idPrefix}-grade`}
          className="text-[15px] font-medium text-muted"
        >
          LLM spend grade
        </h2>
        <p className="mt-1 font-mono text-[28px]/[34px] tracking-figure tabular-nums">
          <span className="sr-only">
            Grade {letter}, {score} out of 100
          </span>
          <span aria-hidden="true">
            <RollingNumber
              value={String(score)}
              intro="load"
              delay={INTRO_MS}
            />{" "}
            <span className="text-muted">/ 100</span>
          </span>
        </p>
      </div>
      {/* The tiles rise in first (MagicBento), then the ring fills. */}
      <div
        aria-hidden="true"
        className="sink m-auto size-36 [--depth:44px] shrink-0 sm:size-44 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:mr-4 xl:size-72"
      >
        <GradeRing
          score={score}
          letter={letter}
          intro
          delay={INTRO_MS}
          className="size-full"
        >
          <GradeLetter
            letter={letter}
            intro
            delay={INTRO_MS + 100}
            className="sink text-[56px] [--depth:40px] font-semibold tracking-figure sm:text-[72px] xl:text-[128px]"
          />
        </GradeRing>
      </div>
      <p className="xl:self-end xl:text-lg">{keepDates(props.verdict)}</p>
    </div>
  );
}
