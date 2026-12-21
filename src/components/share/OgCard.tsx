import type { Letter } from "@/engine";
import type { ShareSummary } from "./summary";

// The report's preview image, 1200 × 630, drawn by next/og (Satori), not a
// browser: flexbox only, inline styles only, and no CSS variables, so the
// theme colours from app/globals.css are repeated here as hex.
const C = {
  background: "#fafaf7",
  ink: "#16181d",
  muted: "#5b616e",
  hairline: "#e4e2dc",
  accent: "#0f766e",
  danger: "#b42318",
  warningTint: "#fff4e5",
  warningInk: "#8a4b00",
  white: "#ffffff",
};

// [background, letter, border]. Every badge has a 4 px border so all are the
// same size; only C's differs from its background.
const BADGE: Record<Letter, [string, string, string]> = {
  A: [C.accent, C.white, C.accent],
  B: [C.accent, C.white, C.accent],
  C: [C.warningTint, C.warningInk, C.warningInk],
  D: [C.danger, C.white, C.danger],
  F: [C.danger, C.white, C.danger],
};

// Only Geist Regular ships with next/og, so heavy type is drawn as Regular
// with an outline in the same colour.
const heavy = (color: string, px: number) => ({
  color,
  WebkitTextStroke: `${px}px ${color}`,
});

const HEADLINE_WIDTH = 740;

// The largest headline size (px) that keeps it to two lines in the right
// column, from an average glyph width of 0.56 em (0.62 em for the longest
// word, usually the figure, which must fit on one line).
function headlineSize(headline: string): number {
  const longest = Math.max(...headline.split(" ").map((w) => w.length));
  return Math.floor(
    Math.min(
      84,
      (1.7 * HEADLINE_WIDTH) / (headline.length * 0.56),
      HEADLINE_WIDTH / (longest * 0.62),
    ),
  );
}

export function OgCard(props: { summary: ShareSummary; host: string }) {
  const { letter, score, headline, sub, standing } = props.summary;
  const [badgeBg, badgeInk, badgeBorder] = BADGE[letter];
  const accentFigure = standing === "savings" || standing === "nearly";
  const size = headlineSize(headline);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: C.background,
        color: C.ink,
        padding: "48px 72px 40px 84px",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 12,
          background: C.accent,
        }}
      />
      <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
        <div style={{ fontSize: 34, ...heavy(C.ink, 1.6) }}>Rightsize</div>
        <div style={{ fontSize: 26, color: C.muted }}>LLM spend report</div>
      </div>

      <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 64 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 240,
              height: 240,
              borderRadius: 32,
              background: badgeBg,
              border: `4px solid ${badgeBorder}`,
              fontSize: 150,
              lineHeight: 1,
              ...heavy(badgeInk, 6),
            }}
          >
            {letter}
          </div>
          <div style={{ fontSize: 32, color: C.muted }}>{`${score} / 100`}</div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: HEADLINE_WIDTH,
            gap: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              columnGap: size * 0.26,
              fontSize: size,
              lineHeight: 1.1,
              letterSpacing: -1,
            }}
          >
            {headline.split(" ").map((word, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: words repeat and never reorder
                key={i}
                style={heavy(
                  accentFigure && word.includes("$") ? C.accent : C.ink,
                  2,
                )}
              >
                {word}
              </span>
            ))}
          </div>
          {/* Each " · " part stays whole, so a wrap never splits a figure. */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              columnGap: 8,
              fontSize: 30,
              lineHeight: 1.3,
              color: C.muted,
            }}
          >
            {sub.split(" · ").map((part, i, all) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: parts never reorder
              <span key={i} style={{ whiteSpace: "nowrap" }}>
                {i < all.length - 1 ? `${part} ·` : part}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: `2px solid ${C.hairline}`,
          paddingTop: 24,
          fontSize: 28,
        }}
      >
        <div style={heavy(C.accent, 0.5)}>Grade your own LLM bill</div>
        <div style={{ color: C.muted }}>{props.host}</div>
      </div>
    </div>
  );
}
