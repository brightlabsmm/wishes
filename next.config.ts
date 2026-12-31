import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Changes on every deploy, so the page can load /show.js under a new URL and no cache serves an old script.
  env: { NEXT_PUBLIC_BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()) },
};

export default nextConfig;
