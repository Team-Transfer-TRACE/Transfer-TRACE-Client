import { defineConfig } from "orval";

export default defineConfig({
  trace: {
    input: {
      target: "./openapi.sample.yaml", // 받는 파일 경로 (지금은 임시로 만든 목업 api)
    },
    output: {
      clean: true, // 기존에 생성된 파일을 지우고 새로 생성할지 여부
      formatter: "prettier", // prettier를 사용하여 생성된 파일을 포맷팅할지 여부
      schemas: "./src/shared/api/generated/sample", // 스키마가 생성될 경로
    },
  },
});
