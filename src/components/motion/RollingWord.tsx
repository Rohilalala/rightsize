"use client";

import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";

// A word (or, with `block`, a short text) that rolls when it changes: the
// old one up and out, the new one in from below, under soft edges
// (app/globals.css, "Motion"). The slot's width (a block's height) follows
// from the old size to the new over the same 420 ms, so the words after it
// slide along instead of jumping.
export function RollingWord(props: {
  value: string;
  delay?: number;
  block?: boolean;
  className?: string;
}) {
  const { value, delay = 0, block = false } = props;
  const [st, setSt] = useState({ value, prev: "", seq: 0 });
  if (st.value !== value) setSt({ value, prev: st.value, seq: st.seq + 1 });
  const box = useRef<HTMLSpanElement>(null);
  const size = useRef(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs per change
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const prop = block ? "height" : "width";
    el.style[prop] = "";
    el.style.transition = "";
    const target = el.getBoundingClientRect()[prop];
    const from = size.current;
    size.current = target;
    if (
      st.seq === 0 ||
      !from ||
      Math.abs(from - target) < 0.5 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    el.style[prop] = `${from}px`;
    void el.offsetWidth;
    el.style.transition = `${prop} 420ms var(--ease-roll) ${delay}ms`;
    el.style[prop] = `${target}px`;
    const done = (e: TransitionEvent) => {
      if (e.target !== el) return;
      el.style[prop] = "";
      el.style.transition = "";
    };
    el.addEventListener("transitionend", done);
    return () => el.removeEventListener("transitionend", done);
  }, [st.seq]);

  const moved = st.seq > 0;
  return (
    <span
      ref={box}
      className={`rw ${props.className ?? ""}`}
      data-block={block ? "" : undefined}
      data-moved={moved ? "" : undefined}
      style={{ "--delay": `${delay}ms` } as CSSProperties}
    >
      <span className="rw-clip">
        <span key={`n${st.seq}`} data-new="">
          {value}
        </span>
        {moved && (
          <span key={`o${st.seq}`} data-old="" aria-hidden="true">
            {st.prev}
          </span>
        )}
      </span>
    </span>
  );
}
