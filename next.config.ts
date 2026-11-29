import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  agentRules: false,
  outputFileTracingIncludes: { "/*": ["./data/synthetic/**/*.csv"] },
};

export default config;
