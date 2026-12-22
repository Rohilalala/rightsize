"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import {
  bandOf,
  fillStep,
  LETTER_STRIP,
  letterIndex,
  litCount,
  TICKS,
} from "./motion";

// The grade ring: 48 ticks lit to the score. A rising score fills up tick by
// tick clockwise from the old count, a falling one fills out anticlockwise,
// and a new band colour travels round as a wave (app/globals.css, "Motion").
// `off` darkens every tick (the hero while the visitor types). `intro` fills
// it up from zero on first paint. The lit state is set at once; the CSS
// delays make the sweep.
export function GradeRing(props: {
  score: number;
  letter: string;
  off?: boolean;
  intro?: boolean;
  delay?: number; // ms before the sweep starts
  className?: string;
  children?: ReactNode;
}) {
  const lit = props.off ? 0 : litCount(props.score);
  const [st, setSt] = useState({ lit, from: 0, seq: 0 });
  if (st.lit !== lit) setSt({ lit, from: st.lit, seq: st.seq + 1 });
  const moved = st.seq > 0;
  const from = moved ? st.from : 0;
  const keep = moved ? Math.min(st.from, lit) : 0;
  return (
    <div
      className={`grade-ring ${props.className ?? ""}`}
      data-band={bandOf(props.letter)}
      data-intro={props.intro && !moved ? "" : undefined}
      style={
        {
          "--from": from,
          "--step": `${fillStep(from, lit)}ms`,
          "--ring-delay": `${props.delay ?? 0}ms`,
        } as CSSProperties
      }
    >
      <svg
        viewBox="0 0 80 80"
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        {Array.from({ length: TICKS }, (_, i) => (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed ticks
            key={i}
            transform={`rotate(${(360 * i) / TICKS} 40 40)`}
          >
            <line
              x1="40"
              y1="3"
              x2="40"
              y2="12"
              strokeWidth={138 / TICKS}
              strokeLinecap="round"
              data-lit={i < lit ? "" : undefined}
              data-keep={i < keep ? "" : undefined}
              style={{ "--i": i } as CSSProperties}
            />
          </g>
        ))}
      </svg>
      <div className="relative grid size-full place-items-center">
        {props.children}
      </div>
    </div>
  );
}

// The letter in the ring: the strip F D C B A, so a better grade rolls up
// through the letters between and a worse one rolls down.
export function GradeLetter(props: {
  letter: string;
  intro?: boolean;
  delay?: number;
  className?: string;
}) {
  const [st, setSt] = useState({ letter: props.letter, seq: 0 });
  if (st.letter !== props.letter)
    setSt({ letter: props.letter, seq: st.seq + 1 });
  return (
    <span
      className={`ring-letter ${props.className ?? ""}`}
      data-intro={props.intro && st.seq === 0 ? "" : undefined}
      style={
        {
          "--l": letterIndex(props.letter),
          "--delay": `${props.delay ?? 0}ms`,
        } as CSSProperties
      }
    >
      <span className="sr-only">{props.letter}</span>
      <span
        aria-hidden="true"
        className="ring-letter-strip"
        data-strip={LETTER_STRIP}
      />
    </span>
  );
}
