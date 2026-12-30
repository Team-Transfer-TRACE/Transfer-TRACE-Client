import { QueryClient } from "@tanstack/react-query";
import { isHTTPError } from "ky";

const MAX_RETRY_COUNT = 1;

let browserQueryClient: QueryClient | undefined;

function shouldRetry(failureCount: number, error: Error) {
  if (isHTTPError(error) && error.response.status < 500) return false;

  return failureCount < MAX_RETRY_COUNT;
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: shouldRetry,
      },
    },
  });
}

export function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient();

  browserQueryClient ??= createQueryClient();
  return browserQueryClient;
}
