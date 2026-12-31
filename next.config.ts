import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  org: "transfer-trace-client",
  project: "transfer-trace-web",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  bundleSizeOptimizations: { excludeDebugStatements: true },
});
