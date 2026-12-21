"use client";

import { useEffect } from "react";

// Reveals every `[data-rise]` block on the page the first time it scrolls
// into view (blocks already on screen rise at once), 80 ms apart among those
// that arrive together. The look is in app/globals.css; with reduced motion
// nothing is hidden, so this only marks blocks as in. One per page; imports
// nothing but React.
export function RiseIn() {
  useEffect(() => {
    const blocks = document.querySelectorAll<HTMLElement>(
      '[data-rise]:not([data-rise="in"])',
    );
    const show = (el: HTMLElement, delay: number) => {
      el.style.setProperty("--rise-delay", `${delay}ms`);
      el.dataset.rise = "in";
    };
    if (
      typeof IntersectionObserver === "undefined" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      for (const el of blocks) show(el, 0);
      return;
    }
    const seen = new IntersectionObserver(
      (entries) => {
        let order = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          seen.unobserve(entry.target);
          show(entry.target as HTMLElement, order++ * 80);
        }
      },
      { threshold: 0.15 },
    );
    for (const el of blocks) seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return null;
}
