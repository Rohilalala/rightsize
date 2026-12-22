import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // next dev logs every Server Function call with its arguments by default:
  // a lead's email and company, a workload's labels. Nothing typed may reach
  // a log (next-config-js/logging.md, "Server Functions").
  logging: { serverFunctions: false },
  // A workload is a few KB; the default limit is 1 MB
  // (next-config-js/serverActions.md).
  experimental: { serverActions: { bodySizeLimit: "64kb" } },
  poweredByHeader: false,
  // next/image is not used, yet /_next/image would still resize a report's
  // preview image to any allowed width, with no rate limit.
  images: { unoptimized: true },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
        },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
