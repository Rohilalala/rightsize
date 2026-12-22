"use client";

import { useEffect, useRef, useState } from "react";

// When an element's first-appearance motion plays. "load": from the first
// paint (the attribute is in the server HTML, so it plays and ends without
// scripts). "view": the first time it scrolls into view; the server HTML
// shows the final state, and only an element still off screen when scripts
// run waits for its moment ("wait", never seen). Reduced motion: never.
export type Intro = "load" | "view";
export type Phase = "play" | "wait" | "static";

export function useFirstView<T extends Element>(intro?: Intro) {
  const ref = useRef<T>(null);
  const [phase, setPhase] = useState<Phase>(
    intro === "load" ? "play" : "static",
  );
  useEffect(() => {
    const el = ref.current;
    if (intro !== "view" || !el || typeof IntersectionObserver === "undefined")
      return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) return; // already seen as final
    setPhase("wait");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setPhase("play");
        io.disconnect();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [intro]);
  return [ref, phase] as const;
}
