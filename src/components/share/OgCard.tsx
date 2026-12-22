import type { Letter } from "@/engine";
import type { ShareSummary } from "./summary";

// The report's preview image, 1200 × 630, drawn by next/og (Satori), not a
// browser: flexbox only, inline styles only, and no CSS variables, so the
// theme colours from app/globals.css are repeated here as hex. Muted and
// hairline are the theme's ink at 68% and 14%, flattened onto the background.
const C = {
  background: "#000000",
  ink: "#ffffff",
  muted: "#b3b3b3",
  hairline: "#2e2e2e",
  accent: "#3ec8ab",
  onAccent: "#000000",
  amber: "#ffb254",
  alert: "#ff9093",
};

// The dial's lit segments, by letter, as on the report.
const LIT: Record<Letter, string> = {
  A: C.accent,
  B: C.accent,
  C: C.amber,
  D: C.alert,
  F: C.alert,
};

// The grade as the report's segmented dial: 48 segments on a ring, lit to
// the score (a segment whose middle the score passes), drawn as plain
// rotated bars. `size` is the dial's width in px.
// With no letter (the home page's card, which grades nothing) it is lit in
// white with an empty middle.
export function Dial(props: { letter?: Letter; score: number; size: number }) {
  const { size } = props;
  const length = size * (9 / 80);
  const width = size * (2.875 / 80);
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: size,
        height: size,
      }}
    >
      {Array.from({ length: 48 }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed segments
          key={i}
          style={{
            position: "absolute",
            left: size / 2 - width / 2,
            top: size * (3 / 80),
            width,
            height: length,
            borderRadius: width,
            background:
              (i + 0.5) / 48 < props.score / 100
                ? props.letter
                  ? LIT[props.letter]
                  : C.ink
                : C.hairline,
            transform: `rotate(${(360 * i) / 48}deg)`,
            transformOrigin: `${width / 2}px ${size / 2 - size * (3 / 80)}px`,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 120,
          lineHeight: 1,
          ...heavy(C.ink, 5),
        }}
      >
        {props.letter}
      </div>
    </div>
  );
}

// The app's mark (components/SiteHeader.tsx): 12 segments, nine lit.
function Mark({ size }: { size: number }) {
  const width = size * (2.6 / 32);
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: size,
        height: size,
      }}
    >
      {Array.from({ length: 12 }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed segments
          key={i}
          style={{
            position: "absolute",
            left: size / 2 - width / 2,
            top: size * (3 / 32),
            width,
            height: size * (5.5 / 32),
            borderRadius: width,
            background: i < 9 ? C.ink : C.hairline,
            transform: `rotate(${i * 30}deg)`,
            transformOrigin: `${width / 2}px ${size / 2 - size * (3 / 32)}px`,
          }}
        />
      ))}
    </div>
  );
}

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
        padding: "48px 78px 40px 78px",
        position: "relative",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Mark size={34} />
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
          <Dial letter={letter} score={score} size={240} />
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
            background: C.ink,
            fontSize: 36,
            lineHeight: 1.2,
            ...heavy(C.onAccent, 1),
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
