"use client";

import { type CSSProperties, useState } from "react";
import { type Intro, useFirstView } from "./useFirstView";

// A bar of segments whose widths morph (app/globals.css, "Motion"): each is
// its value's share of `total`; one that drops to zero collapses. `intro`
// grows it from nothing on first appearance. Decorative: the figures beside
// it carry the numbers.
export function MorphBar(props: {
  segments: { key: string; value: number; className: string }[];
  total: number;
  intro?: Intro;
  delay?: number;
  className?: string;
}) {
  const [ref, phase] = useFirstView<HTMLDivElement>(props.intro);
  const sig = props.segments.map((s) => s.value).join("|") + props.total;
  const [st, setSt] = useState({ sig, seq: 0 });
  if (st.sig !== sig) setSt({ sig, seq: st.seq + 1 });
  const pct = (v: number) =>
    props.total > 0 ? `${Math.max(0, (v / props.total) * 100)}%` : "0%";
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`bar ${props.className ?? ""}`}
      data-intro={st.seq === 0 && phase !== "static" ? phase : undefined}
      style={{ "--delay": `${props.delay ?? 0}ms` } as CSSProperties}
    >
      {props.segments.map((s) => (
        <span
          key={s.key}
          className={`h-full ${s.className}`}
          style={{ "--w": pct(s.value) } as CSSProperties}
        />
      ))}
    </div>
  );
}
