"use client";

import { type CSSProperties, useState } from "react";

const TICKS = 120;

// A bill as a row of ticks: white for what is still paid, then each cut in
// its lever's colour. When the shares change, every tick that changes does so
// in turn from the left, with a kick (app/globals.css, ".strip"); under a
// mouse the ticks near the pointer stand taller. Decorative: the figures
// beside it carry the numbers.
export function SpendStrip(props: {
  parts: { key: string; value: number; color: string }[];
  delay?: number;
}) {
  const total = props.parts.reduce((t, p) => t + p.value, 0);
  const colours: string[] = [];
  let sum = 0;
  for (const p of props.parts) {
    sum += p.value;
    const end = total > 0 ? Math.round((sum / total) * TICKS) : 0;
    while (colours.length < end) colours.push(p.color);
  }
  const sig = colours.join();
  const [st, setSt] = useState({ sig, colours, prev: colours, seq: 0 });
  if (st.sig !== sig)
    setSt({ sig, colours, prev: st.colours, seq: st.seq + 1 });
  return (
    <div
      aria-hidden="true"
      className="strip"
      style={{ "--delay": `${props.delay ?? 0}ms` } as CSSProperties}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        const at = ((e.clientX - box.left) / box.width) * (TICKS - 1);
        e.currentTarget.style.setProperty("--at", at.toFixed(1));
      }}
      onPointerLeave={(e) => e.currentTarget.style.removeProperty("--at")}
    >
      {colours.map((c, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed ticks
          key={i}
          style={{ "--i": i } as CSSProperties}
        >
          <span
            key={st.prev[i] === c ? "still" : st.seq}
            data-kick={st.seq > 0 && st.prev[i] !== c ? "" : undefined}
            style={{ background: c, "--old": st.prev[i] } as CSSProperties}
          />
        </span>
      ))}
    </div>
  );
}
