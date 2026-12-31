import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "mammoth", "@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/how-it-works": ["./rubric/CHANGELOG.md"],
  },
};

export default nextConfig;
