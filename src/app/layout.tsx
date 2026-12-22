import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteUrl } from "@/components/share/summary";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Makes the generated preview-image URLs absolute. When NEXT_PUBLIC_SITE_URL
  // is unset or not an absolute http(s) URL, falls back to Vercel's production
  // host (VERCEL_PROJECT_PRODUCTION_URL), then to the local dev origin.
  metadataBase: siteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  title: "Rightsize",
  description: "See what your LLM workload costs today and what it could cost.",
};

// Without JavaScript nothing would ever reveal the blocks that rise in: the
// rise-in blocks (components/RiseIn.tsx) and MagicBento's cells, which its
// CSS hides until its script runs. This shows them. (The bento's columns come
// from app/globals.css, script or not.)
const NO_SCRIPT = `[data-rise],.magic-bento[data-intro] .magic-bento__cell{opacity:1!important;transform:none!important}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <noscript>
          <style>{NO_SCRIPT}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
