import type { Preview } from "@storybook/nextjs-vite";

import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@/app/globals.css";

const preview: Preview = {
  parameters: {
    layout: "centered",
    nextjs: { appDirectory: true },
  },
};

export default preview;
