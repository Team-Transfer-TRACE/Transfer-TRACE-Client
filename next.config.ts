import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { readdirSync } from "node:fs";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  compiler: {
    defineServer: {
      // Discord에 표시할 수 있는 경로를 빌드 시점의 프로젝트 소스 파일로 한정한다.
      "process.env.TRACE_SENTRY_SOURCE_FILES": readdirSync("src", {
        encoding: "utf8",
        recursive: true,
      })
        .map((file) => `src/${file.replaceAll("\\", "/")}`)
        .filter((file) => /^[\w./()[\]-]+\.[jt]sx?$/.test(file))
        .join("\n"),
    },
  },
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
