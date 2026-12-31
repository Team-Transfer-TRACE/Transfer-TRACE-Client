export const DEFAULT_ERROR_MESSAGE =
  "문제가 발생했어요. 잠시 후 다시 시도해 주세요.";

export const NETWORK_ERROR_MESSAGE =
  "서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.";

export const TIMEOUT_ERROR_MESSAGE =
  "응답이 늦어지고 있어요. 잠시 후 다시 시도해 주세요.";

export const API_ERROR_MESSAGES: Record<string, string> = {
  INVALID_INPUT_VALUE: "입력한 내용을 다시 확인해 주세요.",
  NOT_FOUND: "요청한 정보를 찾을 수 없어요.",
  SERVICE_UNAVAILABLE:
    "지금은 서비스를 이용할 수 없어요. 잠시 후 다시 시도해 주세요.",
};
