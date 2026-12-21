import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // next dev logs every Server Function call with its arguments by default:
  // a lead's email and company, a workload's labels. Nothing typed may reach
  // a log (next-config-js/logging.md, "Server Functions").
  logging: { serverFunctions: false },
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
