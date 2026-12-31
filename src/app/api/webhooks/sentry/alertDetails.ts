export interface SentryEvent {
  project?: number | string;
  issue_id?: string;
  type?: string;
  environment?: string;
  tags?: [string, string][];
  metadata?: { type?: string };
  exception?: { values?: { type?: string }[] };
}

const ALERT_STYLES = {
  preview: { prefix: "🟡 [Preview]", color: 0xfee75c },
  production: { prefix: "🔴 [Production]", color: 0xed4245 },
};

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

export const getAlertEnvironment = (event: SentryEvent) => {
  let environment = event.environment;
  const { tags = [] } = event;
  if (!Array.isArray(tags)) return null;

  for (const tag of tags) {
    if (!Array.isArray(tag) || tag[0] !== "environment") continue;
    const value = tag[1];
    if (typeof value !== "string") return null;
    if (environment !== undefined && environment !== value) return null;
    environment = value;
  }

  if (environment === "preview" || environment === "production") {
    return environment;
  }
  return null;
};

export const getDiscordEmbed = (
  event: SentryEvent,
  environment: keyof typeof ALERT_STYLES,
  issueId: string,
) => {
  const { prefix, color } = ALERT_STYLES[environment];
  const values = event.exception?.values;
  const lastError = Array.isArray(values) ? values.at(-1) : undefined;
  const type = event.metadata?.type ?? lastError?.type;
  const label = type && errorTypes.has(type) ? type : "새 오류";

  return {
    color,
    title: `${prefix} 편입 TRACE · ${label} ↗`,
    url: `https://transfer-trace-client.sentry.io/issues/${issueId}/?environment=${environment}`,
  };
};
