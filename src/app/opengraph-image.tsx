import { ImageResponse } from "next/og";
import { Dial } from "@/components/share/OgCard";
import { HEADLINE, SITE_NAME } from "./landing";

// The home page's preview image, made at build time: the dial, the name and
// the headline, a sentence to a line. A report has its own (r/[id]). Satori,
// not a browser: inline styles and hex colours, as in share/OgCard.tsx.
export const alt = `${SITE_NAME}: ${HEADLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: 72,
        padding: "0 78px",
        background: "#000000",
        color: "#ffffff",
      }}
    >
      <Dial score={75} size={300} />
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ fontSize: 40, color: "#b3b3b3" }}>{SITE_NAME}</div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 66,
            lineHeight: 1.15,
            letterSpacing: -1,
            WebkitTextStroke: "2px #ffffff",
          }}
        >
          {HEADLINE.split(/(?<=\.) /).map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      </div>
    </div>,
    size,
  );
}
