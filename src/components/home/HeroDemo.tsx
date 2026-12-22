"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { DEMO_WORDS } from "@/app/demo";
import { GradeLetter, GradeRing } from "@/components/motion/GradeRing";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { RollingWord } from "@/components/motion/RollingWord";
import { SpendStrip } from "@/components/motion/SpendStrip";
import { formatUsd } from "@/components/report/format";
import { LEVER_BG } from "@/components/report/Swatch";
import type { Lever } from "@/engine";

// What one sample shows, precomputed on the server by the engine
// (app/demo.ts); this file imports no engine, data, schema or server code.
export interface DemoStep {
  words: { task: string; model: string; volume: string; detail: string };
  letter: string;
  score: number;
  current: number;
  optimised: number;
  annual: number;
  savings: { lever: Lever; value: number }[];
}

// Sent by the sample sentence, heard by the plain-English box
// (form/DescribeBox.tsx): open, start from this text, take focus.
export const DESCRIBE_EVENT = "rightsize:describe";

const DWELL_MS = 4200;
// The sentence changes first, then the read-out answers it.
const AT = { word: 70, figures: 180, ring: 180, letter: 280, strip: 240 };

// The live demo under the headline: a sample sentence, its grade, its
// figures, and its bill as a strip of ticks. Samples follow each other while
// it is on screen; hovering, focusing or the pause button holds them, and
// with reduced motion they change only when a segment is pressed.
export function HeroDemo(props: {
  steps: DemoStep[];
  words: typeof DEMO_WORDS;
}) {
  const { steps, words: w } = props;
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const s = steps[step];
  const [a, b, c, d, end] = w.sentence;
  const word = (value: string, n: number) => (
    <RollingWord value={value} delay={n * AT.word} className="text-ink" />
  );
  const sentence = `${a} ${s.words.task} ${b} ${s.words.model}${c} ${s.words.volume} ${d} ${s.words.detail}${end}`;
  const figure = (label: string, value: number, n: number, unit = "") => (
    <div>
      <p className="text-[13px] text-muted">{label}</p>
      <p
        className={`mt-1 flex items-baseline text-[clamp(1.75rem,2.6vw,2.75rem)] font-medium tracking-figure ${n === 2 && value > 0.005 ? "text-accent" : ""}`}
      >
        <RollingNumber
          value={formatUsd(value)}
          delay={AT.figures + n * 80}
          intro="load"
        />
        <span className="text-sm font-normal tracking-normal text-muted">
          {unit}
        </span>
      </p>
    </div>
  );

  return (
    <section
      ref={root}
      aria-label={w.caption}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      style={
        {
          "--dwell": `${DWELL_MS}ms`,
          "--play": seen && !paused && !held ? "running" : "paused",
        } as CSSProperties
      }
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-12 gap-y-8 border-t border-hairline py-10 max-sm:gap-x-6 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent(DESCRIBE_EVENT, { detail: sentence }),
            );
          }}
          className="group col-span-2 block cursor-pointer rounded-row text-left lg:col-span-1"
        >
          <span className="block min-h-[4lh] text-[clamp(1.375rem,2.3vw,2.25rem)]/[1.3] tracking-name text-muted max-lg:min-h-[2lh] max-sm:min-h-[6lh] xl:min-h-[3lh]">
            {a} {word(s.words.task, 0)} {b} {word(s.words.model, 1)}
            {c} {word(s.words.volume, 2)} {d}{" "}
            <RollingWord
              value={`${s.words.detail}${end}`}
              delay={3 * AT.word}
              block
              className="text-ink"
            />
          </span>
          <span className="mt-4 inline-flex min-h-11 items-center gap-2 border-b border-control text-sm font-name tracking-name transition-[border-color] duration-150 group-hover:border-ink motion-reduce:transition-none">
            <span aria-hidden="true" className="caret" />
            {w.cue}
          </span>
        </button>
        <GradeRing
          score={s.score}
          letter={s.letter}
          intro
          delay={AT.ring}
          className="size-56 max-lg:size-48 max-sm:size-36"
        >
          <div className="flex flex-col items-center">
            <GradeLetter
              letter={s.letter}
              intro
              delay={AT.letter}
              className="text-[80px] font-semibold tracking-figure max-lg:text-[56px]"
            />
            <span className="-mt-3 flex items-baseline gap-1 font-mono text-[13px] text-muted">
              <RollingNumber
                value={String(s.score)}
                delay={AT.letter}
                intro="load"
              />
              {w.outOf}
            </span>
          </div>
        </GradeRing>
        <div className="grid gap-5 max-sm:gap-2 lg:min-w-56">
          {figure(w.year, s.annual, 2)}
          <div className="flex gap-x-8 gap-y-2 max-sm:flex-col [&_p:last-child]:text-2xl">
            {figure(w.today, s.current, 0, w.perMonth)}
            {figure(w.could, s.optimised, 1, w.perMonth)}
          </div>
        </div>
      </div>

      <SpendStrip
        delay={AT.strip}
        parts={[
          { key: "kept", value: s.optimised, color: "var(--color-ink)" },
          ...s.savings.map((x) => ({
            key: x.lever,
            value: x.value,
            // LEVER_BG is "bg-<colour name>".
            color: `var(--color-${LEVER_BG[x.lever].slice(3)})`,
          })),
        ]}
      />

      <div className="mt-2 flex flex-col gap-2">
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-[13px] max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3">
          {[
            { key: "kept", name: w.kept, value: s.optimised, bg: "bg-ink" },
            ...s.savings.map((x) => ({
              key: x.lever,
              name: w.levers[x.lever],
              value: x.value,
              bg: LEVER_BG[x.lever],
            })),
          ].map((l) => (
            <li key={l.key} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-[9px] rounded-[3px] ${l.bg}`}
              />
              <span className="text-muted">{l.name}</span>
              <RollingNumber
                value={l.value < 0.005 ? "$0" : formatUsd(l.value)}
                delay={AT.strip}
              />
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          <p className="mr-auto text-[13px] text-muted max-sm:sr-only">
            {w.caption}
          </p>
          {steps.map((x, i) => (
            <button
              key={x.words.task}
              type="button"
              aria-current={i === step ? "step" : undefined}
              data-current={i === step ? "" : undefined}
              onClick={() => setStep(i)}
              className="seg flex size-11 items-center"
            >
              <span className="h-[3px] w-full overflow-hidden rounded-full bg-hairline">
                <span
                  key={i === step ? `run-${step}` : "rest"}
                  className="seg-fill block h-full rounded-full bg-ink"
                  onAnimationEnd={() => setStep((n) => (n + 1) % steps.length)}
                />
              </span>
              <span className="sr-only">
                {w.sample} {i + 1}: {x.words.task}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex size-11 items-center justify-center rounded-full transition-[color,background-color] duration-150 hover:bg-action hover:text-on-action motion-reduce:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4 fill-none stroke-current"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d={paused ? "M5.5 3.5v9l7-4.5z" : "M5.5 3.5v9M10.5 3.5v9"}
              />
            </svg>
            <span className="sr-only">{paused ? w.play : w.pause}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
