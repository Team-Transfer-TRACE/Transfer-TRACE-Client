import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/shared/config/sentry";

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && sentryOptions.dsn) {
    Sentry.init(sentryOptions);
  }
}

export const onRequestError = Sentry.captureRequestError;
