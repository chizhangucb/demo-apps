import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  agentRules: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // On Vercel, /api/filing is the Python function (api/filing.py). `next dev` does not run
  // Python functions, so locally it is served by a route that spawns python/runner.py.
  async rewrites() {
    return process.env.NODE_ENV === "development"
      ? [{ source: "/api/filing", destination: "/api/local-filing" }]
      : [];
  },
};

export default nextConfig;
