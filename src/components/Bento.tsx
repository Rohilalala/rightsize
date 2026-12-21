import type { CSSProperties } from "react";
import MagicBento, {
  type MagicBentoItem,
} from "@/components/reactbits/MagicBento";

// MagicBento's theme variables, set to the meter's colours (app/globals.css)
// instead of its purple-tinted dark theme: a flat surface, ink and muted ink,
// wells in the page colour, hairlines at 14% ink. Its two shadows and its
// glow strengths are kept.
const THEME = {
  "--mb-surface": "var(--color-surface)",
  "--mb-edge": "var(--color-ring)",
  "--mb-highlight": "transparent",
  "--mb-tile": "var(--color-surface)",
  "--mb-tile-edge": "var(--color-ring)",
  "--mb-tile-highlight": "transparent",
  "--mb-well": "var(--color-well)",
  "--mb-well-edge": "transparent",
  "--mb-ink": "var(--color-ink)",
  "--mb-muted": "var(--color-muted)",
  "--mb-faint": "color-mix(in srgb, var(--color-ink) 30%, transparent)",
  "--mb-line": "var(--color-hairline)",
  "--mb-secondary": "var(--color-muted)",
  "--mb-secondary-ink": "var(--color-background)",
  "--mb-cursor-stroke": "var(--color-background)",
  "--mb-ring": "var(--color-surface)",
  "--mb-focus": "var(--color-accent)",
} as CSSProperties;

// The owner's configuration. The glow colour is the accent as a literal:
// MagicBento parses it as hex to build its rgb() glow, so a CSS variable
// cannot be passed (the one raw hex outside globals.css, OgCard and
// reactbits/).
const GLOW = "#3ec8ab";

// MagicBento with the app's look. Fixed-size tiles: it clips content to its
// row height, so only content of a known size goes in (the report's summary,
// the home page's steps). Never its built-in `visual` artwork: it shows made-up
// figures and names. Tiles take no `href` or `onClick`: they stay plain,
// unfocusable boxes, and nothing in them is a control.
// The wrapper sets the container that app/globals.css uses to give the grid,
// from the server's first paint, the column count MagicBento's script would
// pick (`columns` 4 → `bento4`, 3 → `bento3`).
export function Bento(props: {
  items: MagicBentoItem[];
  columns: 3 | 4;
  rowHeight: number;
  textAutoHide?: boolean;
  intro?: boolean;
}) {
  const { columns, ...rest } = props;
  return (
    <div className={columns === 4 ? "@container/bento4" : "@container/bento3"}>
      <MagicBento
        columns={columns}
        gap={12}
        radius={20}
        enableBorderGlow={true}
        enableSpotlight={true}
        spotlightRadius={300}
        clickEffect={true}
        glowColor={GLOW}
        style={THEME}
        {...rest}
      />
    </div>
  );
}
