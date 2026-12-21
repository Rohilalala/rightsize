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
  // Makes the generated preview-image URLs absolute. Falls back to the local
  // dev origin when NEXT_PUBLIC_SITE_URL is unset or not an absolute URL.
  metadataBase: siteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  title: "Rightsize",
  description: "See what your LLM workload costs today and what it could cost.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
