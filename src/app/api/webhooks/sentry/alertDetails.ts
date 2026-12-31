interface Frame {
  filename?: string;
  abs_path?: string;
  in_app?: boolean;
  lineno?: number;
  colno?: number;
}

interface Exception {
  type?: string;
  value?: string;
  stacktrace?: { frames?: Frame[] };
}

export interface SentryError {
  metadata?: { type?: string; value?: string; filename?: string };
  exception?: { values?: Exception[] };
  stacktrace?: { frames?: Frame[] };
  message?: string;
  timestamp?: number | string;
  datetime?: string;
}

const errorTypes = new Set([
  "Error",
  "TypeError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "URIError",
  "AggregateError",
  "AbortError",
  "HTTPError",
  "NetworkError",
  "TimeoutError",
  "ChunkLoadError",
]);

// 오류 원문은 사용자 입력을 포함할 수 있어, 확인된 메시지의 고정 부분만 보낸다.
const safeMessages = [
  "Cannot read properties of undefined",
  "Cannot read properties of null",
  "Cannot set properties of undefined",
  "Cannot set properties of null",
  "Maximum call stack size exceeded",
  "Unexpected end of JSON input",
  "Failed to fetch",
  "Request failed due to a network error",
  "NetworkError when attempting to fetch resource",
  "Failed to load resource",
  "Invalid time value",
  "Hydration failed",
  "NEXT_PUBLIC_API_BASE_URL을 http로 시작하는 주소로 설정해 주세요.",
];

const getMessage = (value: unknown) => {
  if (typeof value !== "string") return;
  const known = safeMessages.find((text) => value.startsWith(text));
  if (known) return known;

  const status = /^Request failed with status code ([45]\d\d)\b/.exec(value);
  if (status) return `HTTP ${status[1]} 요청 실패`;
  if (value.endsWith(" is not defined"))
    return "정의되지 않은 변수를 참조했어요.";
  if (value.endsWith(" is not a function"))
    return "함수가 아닌 값을 호출했어요.";
  if (value.startsWith("Unexpected token"))
    return "예상하지 못한 토큰을 발견했어요.";
  if (value.startsWith("Request timed out")) return "요청 시간이 초과됐어요.";
};

const getSourcePath = (value: unknown, files: ReadonlySet<string>) => {
  if (typeof value !== "string") return;
  const path = "/" + value.split(/[?#]/, 1)[0].replaceAll("\\", "/");
  const start = path.lastIndexOf("/src/");
  if (start === -1 || path.includes("/node_modules/")) return;
  const file = path.slice(start + 1);
  if (files.has(file) && file.length <= 300) return file;
};

const isPosition = (value: unknown) =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value > 0 &&
  value < 1_000_000;

const getLocation = (
  frames: Frame[] | undefined,
  filename: unknown,
  files: ReadonlySet<string>,
) => {
  // Sentry는 실제 예외가 발생한 프레임을 맨 마지막에 보낸다.
  if (Array.isArray(frames)) {
    for (let i = frames.length - 1; i >= 0; i--) {
      const frame = frames[i];
      if (!frame || frame.in_app === false) continue;
      const file =
        getSourcePath(frame.filename, files) ??
        getSourcePath(frame.abs_path, files);
      if (!file) continue;
      if (!isPosition(frame.lineno)) return file;
      const column = isPosition(frame.colno) ? `:${frame.colno}` : "";
      return `${file}:${frame.lineno}${column}`;
    }
  }
  return getSourcePath(filename, files) ?? "위치 확인 불가";
};

const kst = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const getEventTime = ({ timestamp, datetime }: SentryError) => {
  for (const value of [timestamp, datetime]) {
    let milliseconds: number;
    if (
      typeof value === "number" ||
      (typeof value === "string" && /^\d{10}(\.\d+)?$/.test(value))
    ) {
      milliseconds = Number(value) * 1000;
    } else if (
      typeof value === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(value)
    ) {
      milliseconds = Date.parse(value);
    } else continue;
    if (milliseconds > 0 && milliseconds < 1e13) {
      const { year, month, day, hour, minute, second } = Object.fromEntries(
        kst.formatToParts(milliseconds).map(({ type, value }) => [type, value]),
      );
      return `${year}.${month}.${day} ${hour}:${minute}:${second} KST`;
    }
  }
  return "발생 시간 확인 불가";
};

export const getAlertDetails = (
  event: SentryError,
  files: ReadonlySet<string>,
) => {
  const values = event.exception?.values;
  const exception = Array.isArray(values) ? values.at(-1) : undefined;
  const type = event.metadata?.type ?? exception?.type;
  return {
    label: typeof type === "string" && errorTypes.has(type) ? type : "새 오류",
    message:
      getMessage(event.metadata?.value) ??
      getMessage(exception?.value) ??
      getMessage(event.message) ??
      "개인정보 보호를 위해 원문 생략",
    location: getLocation(
      exception?.stacktrace?.frames ?? event.stacktrace?.frames,
      event.metadata?.filename,
      files,
    ),
    time: getEventTime(event),
  };
};

const ALERT_STYLES = {
  preview: { prefix: "🟡 [Preview]", color: 0xfee75c },
  production: { prefix: "🔴 [Production]", color: 0xed4245 },
};

export const getDiscordEmbed = (
  details: ReturnType<typeof getAlertDetails>,
  environment: keyof typeof ALERT_STYLES,
  issueId: string,
) => {
  const { prefix, color } = ALERT_STYLES[environment];
  const { label, message, location, time } = details;
  const path = location.startsWith("src/") ? `\`${location}\`` : location;

  return {
    color,
    title: `${prefix} 편입 TRACE · ${label} ↗`,
    url: `https://transfer-trace-client.sentry.io/issues/${issueId}/?environment=${environment}`,
    description: [message, `📍 ${path}`, `🕐 ${time}`].join("\n\n"),
  };
};
