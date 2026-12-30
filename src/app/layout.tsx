import type { Metadata } from "next";

import { QueryProvider } from "@/shared/components/QueryProvider";

import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "편입 TRACE",
  description: "편입 수험생의 기출 풀이와 학습 기록을 돕는 웹 서비스",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
