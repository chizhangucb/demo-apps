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
  // On Vercel, /api/optimize is the Python function (api/optimize.py). `next dev` does not run
  // Python functions, so locally it is served by a route that spawns python/runner.py.
  async rewrites() {
    return process.env.NODE_ENV === "development"
      ? [{ source: "/api/optimize", destination: "/api/local-optimize" }]
      : [];
  },
};

export default nextConfig;
