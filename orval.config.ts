import { defineConfig } from "orval";

export default defineConfig({
  trace: {
    input: {
      target: "./openapi.sample.yaml", // 받는 파일 경로 (지금은 임시로 만든 목업 api)
    },
    output: {
      schemas: "./src/shared/api/generated/sample", // 스키마가 생성될 경로
    },
  },
});
