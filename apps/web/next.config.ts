import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@minifocus/types", "@minifocus/utils", "@minifocus/ui"],
};

export default nextConfig;
