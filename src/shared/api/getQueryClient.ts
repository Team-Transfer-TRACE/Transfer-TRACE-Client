import { QueryClient } from "@tanstack/react-query";
import { isHTTPError, isNetworkError, isTimeoutError } from "ky";

const MAX_RETRY_COUNT = 1;

let browserQueryClient: QueryClient | undefined;

const shouldRetry = (failureCount: number, error: Error) => {
  if (failureCount >= MAX_RETRY_COUNT) return false;
  if (isHTTPError(error)) return error.response.status >= 500;

  return isNetworkError(error) || isTimeoutError(error);
};

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: shouldRetry,
      },
    },
  });

export const getQueryClient = () => {
  if (typeof window === "undefined") return createQueryClient();

  browserQueryClient ??= createQueryClient();
  return browserQueryClient;
};
