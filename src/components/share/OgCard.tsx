import type { Letter } from "@/engine";
import type { ShareSummary } from "./summary";

// The report's preview image, 1200 × 630, drawn by next/og (Satori), not a
// browser: flexbox only, inline styles only, and no CSS variables, so the
// theme colours from app/globals.css are repeated here as hex.
const C = {
  background: "#fafaf7",
  ink: "#16181d",
  muted: "#5b616e",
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

// Width of the text column beside the badge, and the sub's font size.
const COLUMN = 740;
const SUB_SIZE = 30;
// Average glyph width of a sub, in em. Letters measure about 0.47 em in
// rendered cards, but a digit-heavy sub ("Now $10,000,000/month · …") about
// 0.57, so the width is judged at the digit rate or a figure wraps mid-way.
const SUB_EM_PER_CHAR = 0.58;

// A dollar headline breaks after "a year": "$26,789 a year" / "could be saved".
export function headlineLines(headline: string): string[] {
  const m = /^(\S+ a year) (.+)$/.exec(headline);
  return m ? [m[1], m[2]] : [headline];
}

// The sub on one line when it fits; otherwise each " · " part on its own
// line without the separator, so no line ends in "·".
export function subLines(sub: string): string[] {
  return sub.length * SUB_SIZE * SUB_EM_PER_CHAR <= COLUMN
    ? [sub]
    : sub.split(" · ");
}

// The largest headline size (px), up to 84, at which every line fits.
function headlineSize(lines: string[]): number {
  const longest = Math.max(...lines.map((l) => l.length));
  return Math.floor(Math.min(84, COLUMN / (longest * 0.56)));
}

export function OgCard(props: { summary: ShareSummary; host: string }) {
  const { letter, score, headline, sub, standing } = props.summary;
  const [badgeBg, badgeInk, badgeBorder] = BADGE[letter];
  const accentFigure = standing === "savings" || standing === "nearly";
  const lines = headlineLines(headline);
  const size = headlineSize(lines);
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
            width: COLUMN,
            gap: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: size,
              lineHeight: 1.1,
              letterSpacing: -1,
            }}
          >
            {lines.map((line, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: lines never reorder
                key={i}
                style={{ display: "flex", columnGap: size * 0.26 }}
              >
                {line.split(" ").map((word, j) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: words repeat and never reorder
                    key={j}
                    style={heavy(
                      accentFigure && word.includes("$") ? C.accent : C.ink,
                      2,
                    )}
                  >
                    {word}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: SUB_SIZE,
              lineHeight: 1.3,
              color: C.muted,
            }}
          >
            {subLines(sub).map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines never reorder
              <div key={i}>{line}</div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: "flex" }}>
        {/* Two unbreakable parts: a long host moves to its own line whole. */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            columnGap: 12,
            maxWidth: "100%",
            padding: "14px 40px",
            borderRadius: 999,
            background: C.accent,
            fontSize: 36,
            lineHeight: 1.2,
            ...heavy(C.white, 1),
          }}
        >
          <span style={{ whiteSpace: "nowrap" }}>
            Grade your own LLM bill →
          </span>
          <span style={{ whiteSpace: "nowrap" }}>{props.host}</span>
        </div>
      </div>
    </div>
  );
}
