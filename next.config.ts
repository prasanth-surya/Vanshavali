import type { NextConfig } from "next";

// BASE_PATH is set when the site is served under a folder, as on GitHub
// Pages (/Vanshavali); empty for a host that serves it at the root.
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
  trailingSlash: true, // out/p/akbar/index.html, so any static host serves /p/akbar
  poweredByHeader: false,
  devIndicators: false,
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
