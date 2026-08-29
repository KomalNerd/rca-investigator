import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the local browser-preview proxy hosts to load dev resources (HMR, chunks).
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
