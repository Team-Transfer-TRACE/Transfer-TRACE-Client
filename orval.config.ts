import { defineConfig } from "orval";

const input = { target: "./openapi.sample.yaml" };

export default defineConfig({
  trace: {
    input,
    output: {
      clean: true,
      formatter: "prettier",
      schemas: "./src/shared/api/generated/sample",
    },
  },
  traceZod: {
    input,
    output: {
      clean: true,
      client: "zod",
      formatter: "prettier",
      target: "./src/shared/api/generated/sample-zod/answers.ts",
    },
  },
});
