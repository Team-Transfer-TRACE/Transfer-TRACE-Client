import { after } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

import {
  getAlertDetails,
  getDiscordEmbed,
  type SentryError,
} from "@/app/api/webhooks/sentry/alertDetails";

const MAX_BODY_BYTES = 256 * 1024;
const sourceFiles = new Set(process.env.TRACE_SENTRY_SOURCE_FILES?.split("\n"));

interface AlertEvent extends SentryError {
  project?: number | string;
  issue_id?: string;
  type?: string;
  environment?: string;
  tags?: [string, string][];
}

interface AlertWebhook {
  action?: string;
  data?: { event?: AlertEvent };
}

// 운영 서버가 두 환경의 웹훅을 받으므로 오류 발생 환경은 이벤트에서 읽는다.
const getAlertEnvironment = ({ environment, tags = [] }: AlertEvent) => {
  if (!Array.isArray(tags)) return null;

  for (const tag of tags) {
    if (!Array.isArray(tag) || tag[0] !== "environment") continue;
    if (typeof tag[1] !== "string") return null;
    if (environment !== undefined && environment !== tag[1]) return null;
    environment = tag[1];
  }

  return environment === "preview" || environment === "production"
    ? environment
    : null;
};

// Content-Length가 없는 요청도 서명 검증 전에 크기를 제한한다.
async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);

  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, size);

    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

async function notifyDiscord(
  webhook: string,
  embed: ReturnType<typeof getDiscordEmbed>,
) {
  try {
    const url = new URL(webhook);
    url.searchParams.set("wait", "true");
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [embed],
      }),
    });

    if (!response.ok) console.error("Discord 알림 전송 실패", response.status);
  } catch {
    // 예외 객체나 URL에 포함될 수 있는 웹후크 토큰을 로그에 남기지 않는다.
    console.error("Discord 알림 요청 실패");
  }
}

export async function POST(request: Request) {
  const secret = process.env.SENTRY_WEBHOOK_SECRET;
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  // Alert Action은 프로젝트 slug 대신 DSN 끝에 있는 숫자 ID를 보낸다.
  const projectId =
    process.env.NEXT_PUBLIC_SENTRY_DSN?.trim().match(/\/(\d+)\/?$/)?.[1];
  if (!secret || !webhook || !projectId) {
    return new Response(null, { status: 503 });
  }

  const signature = request.headers.get("sentry-hook-signature");
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) {
    return new Response(null, { status: 401 });
  }

  // Sentry는 JSON 변환 전의 원본 바이트에 서명한다.
  const body = await readBody(request);
  if (!body) return new Response(null, { status: 413 });

  const expected = createHmac("sha256", secret).update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) {
    return new Response(null, { status: 401 });
  }

  if (request.headers.get("sentry-hook-resource") !== "event_alert") {
    return new Response(null, { status: 204 });
  }

  let payload: AlertWebhook;
  try {
    payload = JSON.parse(body.toString("utf8"));
  } catch {
    return new Response(null, { status: 400 });
  }

  const event = payload?.data?.event;
  if (
    payload?.action !== "triggered" ||
    event?.type !== "error" ||
    (typeof event.project !== "number" && typeof event.project !== "string") ||
    String(event.project) !== projectId
  ) {
    return new Response(null, { status: 204 });
  }

  const environment = getAlertEnvironment(event);
  if (!environment) return new Response(null, { status: 204 });

  const id = event.issue_id;
  if (typeof id !== "string" || !/^\d{1,24}$/.test(id)) {
    return new Response(null, { status: 400 });
  }

  const details = getAlertDetails(event, sourceFiles);
  const embed = getDiscordEmbed(details, environment, id);

  // Sentry에 1초 내로 응답할 수 있도록 Discord 전송은 응답 이후에 처리한다.
  after(() => notifyDiscord(webhook, embed));
  return new Response(null, { status: 202 });
}
