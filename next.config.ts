import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: `next build` writes plain HTML/CSS/JS to `out/`, no Node server needed.
  output: "export",
  // The default image optimizer needs a server, so serve images as-is.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
