import assert from "node:assert/strict";
import test from "node:test";

import {
  getAlertDetails,
  getDiscordEmbed,
} from "../src/app/api/webhooks/sentry/alertDetails.ts";

const files = new Set(["src/app/page.tsx", "src/shared/api/apiClient.ts"]);
const isoTime = "2026-12-31T15:05:06.123000Z";

test("오류 메시지의 입력값과 개인 경로를 빼고 가장 최근 앱 프레임만 표시한다", () => {
  const frames = [
    { filename: "src/app/page.tsx", lineno: 4 },
    {
      abs_path:
        "C:\\Users\\sample\\src\\shared\\api\\apiClient.ts?token=secret#id",
      lineno: 27,
      colno: 4,
      context_line: "Bearer secret",
    },
    { filename: "src/app/page.tsx", in_app: false },
    { filename: "/node_modules/example/src/app/page.tsx" },
  ];
  const event = {
    metadata: {
      type: "TypeError",
      value:
        "Cannot read properties of undefined (reading 'sample@example.org')",
    },
    user: { ip_address: "192.0.2.1" },
    exception: { values: [{ stacktrace: { frames } }] },
    datetime: isoTime,
  };
  assert.deepEqual(getAlertDetails(event, files), {
    label: "TypeError",
    message: "Cannot read properties of undefined",
    location: "src/shared/api/apiClient.ts:27:4",
    time: "2027.01.01 00:05:06 KST",
  });
});

test("알 수 없는 타입, 메시지, 파일명, 시간 원문은 보내지 않는다", () => {
  const event = {
    metadata: { type: "AliceError", filename: "src/app/Alice/page.tsx" },
    message: "홍길동 010-0000-0000 sample@example.com @everyone",
    stacktrace: { frames: [{ filename: "https://example.org/user/1234" }] },
    timestamp: "invalid",
  };
  assert.deepEqual(getAlertDetails(event, files), {
    label: "새 오류",
    message: "개인정보 보호를 위해 원문 생략",
    location: "위치 확인 불가",
    time: "발생 시간 확인 불가",
  });
});

test("ky 오류의 HTTP 상태만 남기고 요청 주소와 토큰을 제거한다", () => {
  const value =
    "Request failed with status code 403 Forbidden: GET https://example.org/users/123?token=secret";
  const event = {
    exception: { values: [{ type: "HTTPError", value }] },
    metadata: { filename: "webpack://app/./src/app/page.tsx?token=secret" },
  };
  const details = getAlertDetails(event, files);
  assert.equal(details.label, "HTTPError");
  assert.equal(details.message, "HTTP 403 요청 실패");
  assert.equal(details.location, "src/app/page.tsx");
});

test("형식이 잘못된 필드와 누락된 필드는 같은 방식으로 처리한다", () => {
  const event = {
    metadata: { type: ["Error"], value: {}, filename: 3 },
    exception: { values: [null] },
    stacktrace: { frames: [null, { filename: {} }] },
    timestamp: [],
    datetime: null,
  };
  assert.deepEqual(getAlertDetails(event, files), getAlertDetails({}, files));
});

test("이벤트 시각을 초 단위로 해석하고 잘못된 timestamp는 datetime으로 대체한다", () => {
  const seconds = Date.parse(isoTime) / 1000;
  const expected = getAlertDetails({ datetime: isoTime }, files).time;
  for (const timestamp of [seconds, String(seconds)]) {
    assert.equal(getAlertDetails({ timestamp }, files).time, expected);
  }
  assert.equal(
    getAlertDetails({ timestamp: "invalid", datetime: isoTime }, files).time,
    expected,
  );
});

for (const [environment, prefix, color] of [
  ["preview", "🟡 [Preview]", 0xfee75c],
  ["production", "🔴 [Production]", 0xed4245],
]) {
  test(`${environment} 알림의 색상 바, 제목 링크와 세 줄 본문을 확인한다`, () => {
    const details = getAlertDetails(
      {
        metadata: {
          type: "TypeError",
          value: "Failed to fetch https://example.org/?token=secret",
        },
        stacktrace: {
          frames: [{ filename: "src/app/page.tsx", lineno: 27, colno: 4 }],
        },
        datetime: isoTime,
      },
      files,
    );
    assert.deepEqual(getDiscordEmbed(details, environment, "123"), {
      color,
      title: `${prefix} 편입 TRACE · TypeError ↗`,
      url: `https://transfer-trace-client.sentry.io/issues/123/?environment=${environment}`,
      description:
        "Failed to fetch\n\n📍 `src/app/page.tsx:27:4`\n\n🕐 2027.01.01 00:05:06 KST",
    });
  });
}
