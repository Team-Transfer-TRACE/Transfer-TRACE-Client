# Sentry 에러 알림

같은 오류도 Preview와 Production에서 각각 처음 발생할 때 `#웹-에러알림`에 알립니다.
로컬에서 `NEXT_PUBLIC_SENTRY_DSN`을 설정하면 Sentry에만 기록되고, 비워 두면 수집을 끕니다.

| 오류가 발생한 환경 | 왼쪽 색상 바 | Discord 알림 제목                        |
| ------------------ | ------------ | ---------------------------------------- |
| `preview`          | 노란색       | 🟡 [Preview] 편입 TRACE · TypeError ↗    |
| `production`       | 빨간색       | 🔴 [Production] 편입 TRACE · TypeError ↗ |

## 알림에 표시되는 정보

> **🔴 [Production] 편입 TRACE · TypeError ↗**
>
> Cannot read properties of undefined
>
> 📍 `src/app/page.tsx:27:4`
>
> 🕐 2027.01.01 00:05:06 KST

제목을 누르면 해당 환경의 Sentry 이슈가 열립니다. 열람하려면 프로젝트 접근 권한이 필요합니다.

- 오류 유형과 메시지는 미리 정한 문구와 HTTP 상태 코드만 표시합니다. 알 수 없는 메시지는 `개인정보 보호를 위해 원문 생략`으로 표시합니다. 사용자 정보, 요청 URL, 쿼리, 토큰, 전체 스택은 Discord에 보내지 않습니다.
- 발생 위치는 웹훅 서버 빌드에 포함된 `src` 소스 파일과 일치하는 경로만 표시합니다. 소스맵이 없거나 Preview에만 있는 파일 등 위치를 확인할 수 없는 경우 `위치 확인 불가`로 표시합니다.
- 발생 시간은 Sentry 이벤트의 `timestamp` 또는 `datetime`을 한국 시간으로 변환합니다. 둘 다 없거나 유효하지 않으면 `발생 시간 확인 불가`로 표시합니다.

## 배포와 연결

1. Vercel의 Preview와 Production에 같은 프로젝트의 `NEXT_PUBLIC_SENTRY_DSN`을 설정합니다. 환경 이름은 `NEXT_PUBLIC_VERCEL_ENV`에서 가져옵니다. 직접 설정할 때는 각 환경의 `NEXT_PUBLIC_SENTRY_ENVIRONMENT`에 위 표의 값을 입력합니다.
2. 두 환경의 알림은 운영 서버 한 곳에서 처리합니다. Production에만 `SENTRY_WEBHOOK_SECRET`(Sentry Internal Integration의 Client Secret)과 `DISCORD_WEBHOOK_URL`을 Secret으로 설정합니다.
3. `/api/webhooks/sentry`가 운영에 배포된 뒤 기존 Internal Integration의 Webhook URL에 `https://transfer-trace-client.vercel.app/api/webhooks/sentry`를 입력합니다. [Alert Action](https://www.sentry.help/en/articles/17443113-how-can-i-enable-webhooks-as-an-alert-action-in-sentry)을 켜고 별도의 Issues와 Errors 구독은 꺼 둡니다.
4. Sentry의 **Monitors → Alerts**에서 `transfer-trace-web` 프로젝트에 [알림 규칙](https://docs.sentry.io/product/monitors-and-alerts/alerts/create-alerts/)을 두 개 만듭니다. 상단 **Environment**를 하나는 `preview`, 다른 하나는 `production`으로 지정합니다. [환경별 최초 발생을 판단](https://github.com/getsentry/sentry/blob/master/src/sentry/workflow_engine/handlers/condition/first_seen_event_handler.py#L10-L18)하려면 이 선택이 필요합니다.

| 두 규칙의 공통 항목 | 설정                                                             |
| ------------------- | ---------------------------------------------------------------- |
| When                | A new issue is created                                           |
| If                  | Issue category equals `error`                                    |
| Then                | Send a notification via an integration → 위 Internal Integration |

## 동작 확인

Node.js 24에서 `node --test tests/sentryAlert.test.mjs`로 환경별 색상과 링크, 본문 형식, 개인정보 필터링, 시간 변환을 로컬에서 검사합니다.

동일한 테스트 예외를 로컬, Preview, Production 순으로 발생시켜 각 환경의 Sentry 기록과 위 표의 알림을 확인합니다. 같은 환경에서 반복된 예외는 새 이슈가 생길 때만 알립니다.

서버는 서명을 검증하고 [Issue Alert](https://docs.sentry.io/integrations/integration-platform/webhooks/issue-alerts/)의 프로젝트 ID를 DSN과 대조합니다. 환경이 없거나 태그와 일치하지 않으면 알리지 않습니다. HTTP 202는 발송을 예약했다는 뜻입니다. 실제 수신은 Discord 채널에서 확인합니다.
