import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/shared/config/sentry";

if (sentryOptions.dsn) {
  Sentry.init(sentryOptions);
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
