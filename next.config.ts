import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating "N" Next.js dev-tools badge (it only ever shows in `next dev`).
  devIndicators: false,
  // Pin the project root so a stray package-lock.json in a parent folder isn't mistaken for it.
  outputFileTracingRoot: process.cwd(),
  // The assignment specifies GET /feed, POST /swipe and GET /matches.
  // The handlers live under /api/*; these rewrites expose them at the exact paths too.
  async rewrites() {
    return [
      { source: "/feed", destination: "/api/feed" },
      { source: "/swipe", destination: "/api/swipe" },
      { source: "/matches", destination: "/api/matches" },
    ];
  },
};

export default nextConfig;
