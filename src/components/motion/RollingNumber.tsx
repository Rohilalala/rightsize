"use client";

import { type CSSProperties, useState } from "react";
import {
  DIGIT_STRIP,
  introSpan,
  rollDirection,
  rollSpan,
  splitGlyphs,
} from "./motion";
import { type Intro, useFirstView } from "./useFirstView";

// A formatted figure whose digits roll like an odometer (app/globals.css,
// "Motion"). A larger value rolls up, a smaller one down, columns 45 ms
// apart from the left; a column that appears grows in, one that leaves
// shrinks away. `intro` rolls it in on first appearance. The final value is
// in the server HTML once, as text; the digits and signs that move are
// drawn by the stylesheet, so search, copying and screen readers never meet
// them.
export function RollingNumber(props: {
  value: string;
  delay?: number; // ms before this figure starts
  intro?: Intro;
  className?: string;
}) {
  const { value, delay = 0 } = props;
  const [ref, phase] = useFirstView<HTMLSpanElement>(props.intro);
  const [st, setSt] = useState({ value, prev: "", seq: 0 });
  if (st.value !== value) setSt({ value, prev: st.value, seq: st.seq + 1 });
  const changed = st.seq > 0;
  const glyphs = splitGlyphs(value);
  const style = { "--delay": `${delay}ms` } as CSSProperties;
  const cls = `rn ${props.className ?? ""}`;

  if (!glyphs)
    return (
      <span ref={ref} className={cls} style={style}>
        <span className="sr-only">{value}</span>
        <span
          aria-hidden="true"
          key={st.seq}
          className="rn-group"
          data-enter={changed ? "" : undefined}
        >
          <span>{value}</span>
        </span>
      </span>
    );

  const old = changed ? splitGlyphs(st.prev) : null;
  const dir = changed ? rollDirection(st.prev, value) : null;
  const before = new Map(old?.map((g) => [g.key, g]));
  const now = new Set(glyphs.map((g) => g.key));
  const all = [
    ...glyphs.map((g) => ({ g, leaving: false })),
    ...(old ?? [])
      .filter((g) => !now.has(g.key))
      .map((g) => ({ g, leaving: true })),
  ].sort((a, b) => a.g.rank - b.g.rank);
  let k = 0;
  return (
    <span
      ref={ref}
      className={cls}
      style={style}
      data-intro={!changed && phase !== "static" ? phase : undefined}
    >
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="contents">
        {all.map(({ g, leaving }) => {
          if (leaving)
            return (
              <span
                key={`${g.key}-out-${st.seq}`}
                data-leave=""
                className={g.digit ? "rn-col" : "rn-fix"}
                data-ch={g.digit ? undefined : g.ch}
              >
                {g.digit ? (
                  <span
                    className="rn-strip"
                    data-strip={DIGIT_STRIP}
                    style={{ "--d": g.ch } as CSSProperties}
                  />
                ) : null}
              </span>
            );
          const o = before.get(g.key);
          if (!g.digit)
            return (
              <span
                key={g.key}
                className="rn-fix"
                data-enter={changed && !o ? "" : undefined}
                data-ch={g.ch}
              />
            );
          const col = k++;
          const d = Number(g.ch);
          let span: [number, number] | null = null;
          if (changed) {
            if (o?.digit && dir) span = rollSpan(Number(o.ch), d, dir);
            else if (!o?.digit) span = [d + 7, d + 10];
          } else if (phase !== "static") span = introSpan(d, col);
          const rolls = changed && span !== null && span[0] !== span[1];
          return (
            <span
              key={g.key}
              className="rn-col"
              data-enter={changed && !o ? "" : undefined}
            >
              <span
                key={rolls ? st.seq : "rest"}
                className="rn-strip"
                data-strip={DIGIT_STRIP}
                data-roll={rolls ? "" : undefined}
                style={
                  {
                    "--d": d,
                    "--k": col,
                    ...(span && { "--p0": span[0], "--p1": span[1] }),
                  } as CSSProperties
                }
              />
            </span>
          );
        })}
      </span>
    </span>
  );
}
