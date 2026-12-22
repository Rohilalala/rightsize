"use client";

import { useEffect } from "react";

// Tells every `.shadow-surface` card near the mouse where the pointer is, so
// its hairline lights up there (app/globals.css, "Cursor glow"), the way
// MagicBento lights its own tiles. One per page; renders nothing.
export function CursorGlow() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const cards = document.querySelectorAll<HTMLElement>(".shadow-surface");
        const boxes = [...cards].map((c) => c.getBoundingClientRect());
        cards.forEach((c, i) => {
          c.style.setProperty("--gx", `${e.clientX - boxes[i].left}px`);
          c.style.setProperty("--gy", `${e.clientY - boxes[i].top}px`);
        });
      });
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", onMove);
    };
  }, []);
  return null;
}
