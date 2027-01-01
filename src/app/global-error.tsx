"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="ko">
      <body>
        <main>
          <h1>페이지를 불러오지 못했어요</h1>
          <button type="button" onClick={() => retry()}>
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
