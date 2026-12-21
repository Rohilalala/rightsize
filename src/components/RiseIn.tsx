"use client";

import { useEffect } from "react";

// Reveals every `[data-rise]` block on the page the first time it scrolls
// into view (blocks already on screen rise at once), 80 ms apart among those
// that arrive together, and tells app/globals.css that scripts run. The look
// and the fallbacks are in app/globals.css; with reduced motion nothing is
// hidden, so this only marks blocks as in. One per page; imports nothing but
// React.
export function RiseIn() {
  useEffect(() => {
    // The page's scripts are running: app/globals.css drops its fallback
    // reveal. Past 2.4 s it may already have shown things ("late"): then
    // nothing hides again and nothing rises.
    const root = document.documentElement;
    if (root.dataset.js === undefined)
      root.dataset.js = performance.now() > 2400 ? "late" : "";
    const blocks = document.querySelectorAll<HTMLElement>(
      '[data-rise]:not([data-rise="in"])',
    );
    const show = (el: HTMLElement, delay: number) => {
      el.style.setProperty("--rise-delay", `${delay}ms`);
      el.dataset.rise = "in";
    };
    if (
      root.dataset.js === "late" ||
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
