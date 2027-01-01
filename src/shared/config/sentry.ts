import type { ErrorEvent, EventHint } from "@sentry/nextjs";
import { isHTTPError, isNetworkError, isTimeoutError } from "ky";

export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment:
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ||
    process.env.NEXT_PUBLIC_VERCEL_ENV ||
    "local",
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
  },
  beforeSend(event: ErrorEvent, hint: EventHint) {
    const error = hint.originalException;
    const exceptions = event.exception?.values ?? [];
    const exception = exceptions.at(-1);
    if (!exception) return event;

    if (isHTTPError(error)) {
      exception.value = `${error.request.method} 요청 실패 (${error.response.status})`;
    } else if (isNetworkError(error)) {
      exception.value = "네트워크 연결 실패";
    } else if (isTimeoutError(error)) {
      exception.value = "요청 시간 초과";
    } else {
      return event;
    }

    for (const cause of exceptions.slice(0, -1)) {
      cause.value = cause.value?.replaceAll(error.request.url, "[URL]");
    }
    return event;
  },
};
