import { after } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

import {
  getAlertEnvironment,
  getDiscordEmbed,
  type SentryEvent,
} from "@/app/api/webhooks/sentry/alertDetails";

const MAX_BODY_BYTES = 256 * 1024;

interface AlertWebhook {
  action?: string;
  data?: { event?: SentryEvent };
}

export async function POST(request: Request) {
  const secret = process.env.SENTRY_WEBHOOK_SECRET;
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  const projectId =
    process.env.NEXT_PUBLIC_SENTRY_DSN?.trim().match(/\/(\d+)\/?$/)?.[1];
  if (!secret || !webhook || !projectId) {
    return new Response(null, { status: 503 });
  }

  const signature = request.headers.get("sentry-hook-signature");
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) {
    return new Response(null, { status: 401 });
  }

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

  const embed = getDiscordEmbed(event, environment, id);
  after(() => notifyDiscord(webhook, embed));
  return new Response(null, { status: 202 });
}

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
    console.error("Discord 알림 요청 실패");
  }
}
