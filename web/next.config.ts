import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async rewrites() {
    const target = process.env.INTERNAL_API_URL ?? "http://127.0.0.1:8080";
    return [
      {
        source: "/api/:path*",
        destination: `${target}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
