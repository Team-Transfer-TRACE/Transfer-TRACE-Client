import { isHTTPError, isNetworkError, isTimeoutError } from "ky";

import {
  API_ERROR_MESSAGES,
  DEFAULT_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
} from "@/shared/constants/errorMessages";
import type { ApiResponse } from "@/shared/types/api";

export const getErrorMessage = (error: unknown) => {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (isTimeoutError(error)) return TIMEOUT_ERROR_MESSAGE;

  if (isHTTPError<ApiResponse<null>>(error) && typeof error.data === "object") {
    return API_ERROR_MESSAGES[error.data?.code] ?? DEFAULT_ERROR_MESSAGE;
  }

  return DEFAULT_ERROR_MESSAGE;
};
