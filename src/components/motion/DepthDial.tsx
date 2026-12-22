const TICKS = 72;

// The app's segmented dial, very large and far behind the content: it turns
// and drifts slowly as the page scrolls (app/globals.css, "Parallax").
// Decorative. Its parent is `relative isolate`; the dial is cut at the
// parent's edges, or with `bleed` at the screen's (a parent that stops at the
// page's gutters). Size and place it with `className`.
export function DepthDial(props: { className: string; bleed?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 -z-10 overflow-clip [mask-image:linear-gradient(transparent,#000_22%,#000_78%,transparent)] ${props.bleed ? "-inset-x-12 max-lg:-inset-x-6 max-[480px]:-inset-x-4" : "inset-x-0"}`}
    >
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className={`depth-dial absolute ${props.className}`}
      >
        {Array.from({ length: TICKS }, (_, i) => (
          <line
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed ticks
            key={i}
            x1="100"
            y1="2"
            x2="100"
            y2="26"
            strokeWidth="2.4"
            strokeLinecap="round"
            transform={`rotate(${(360 * i) / TICKS} 100 100)`}
            className="stroke-hairline"
          />
        ))}
      </svg>
    </div>
  );
}
