import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";

const MAX_BODY_BYTES = 256 * 1024;
const PROJECT = "transfer-trace-web";

type IssueWebhook = {
  action?: string;
  data?: {
    issue?: {
      id?: string;
      project?: { slug?: string };
      issueCategory?: string;
      metadata?: { type?: string };
    };
  };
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

async function notifyDiscord(webhook: string, id: string, label: string) {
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
        embeds: [
          {
            color: 0xed4245,
            title: `편입 TRACE · ${label} 발생`,
            description: `Sentry 이슈 #${id} · 제목을 눌러 자세히 보기`,
            url: `https://transfer-trace-client.sentry.io/issues/${id}/`,
          },
        ],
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
  if (!secret || !webhook) return new Response(null, { status: 503 });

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

  if (request.headers.get("sentry-hook-resource") !== "issue") {
    return new Response(null, { status: 204 });
  }

  let event: IssueWebhook;
  try {
    event = JSON.parse(body.toString("utf8"));
  } catch {
    return new Response(null, { status: 400 });
  }

  const issue = event?.data?.issue;
  if (
    event?.action !== "created" ||
    issue?.project?.slug !== PROJECT ||
    issue.issueCategory !== "error"
  ) {
    return new Response(null, { status: 204 });
  }

  const id = issue.id;
  if (typeof id !== "string" || !/^\d{1,24}$/.test(id)) {
    return new Response(null, { status: 400 });
  }

  // 오류 원문에는 개인정보가 포함될 수 있어 오류 유형과 이슈 링크만 전달한다.
  const type = issue.metadata?.type;
  const label =
    typeof type === "string" && /^[A-Za-z][\w.]{0,60}Error$/.test(type)
      ? type
      : "새 오류";

  // Sentry에 1초 내로 응답할 수 있도록 Discord 전송은 응답 이후에 처리한다.
  after(() => notifyDiscord(webhook, id, label));
  return new Response(null, { status: 202 });
}
