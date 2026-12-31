import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "mammoth"],
  outputFileTracingIncludes: {
    "/how-it-works": ["./rubric/CHANGELOG.md"],
  },
};

export default nextConfig;
