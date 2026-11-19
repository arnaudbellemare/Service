const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "authorization",
  "access_token",
  "refresh_token",
  "email",
  "credit_card"
]);

export type TinybirdEventName = "page_hit" | "web_vital";

export interface PageHitPayload {
  session_id: string;
  pathname: string;
  href: string;
  referrer: string;
  locale: string;
  user_agent: string;
  country_guess: string;
  timestamp: string;
}

export interface WebVitalPayload {
  session_id: string;
  name: "CLS" | "FCP" | "LCP" | "TTFB" | "INP";
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  delta: number;
  id: string;
  pathname: string;
  timestamp: string;
}

type TinybirdPayloadMap = {
  page_hit: PageHitPayload;
  web_vital: WebVitalPayload;
};

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const input = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      output[key] = "***";
      continue;
    }
    output[key] = sanitizeValue(entry);
  }
  return output;
}

function tinybirdConfig() {
  return {
    host: import.meta.env.VITE_TINYBIRD_HOST ?? "https://api.tinybird.co",
    token: import.meta.env.VITE_TINYBIRD_TOKEN,
    datasource: import.meta.env.VITE_TINYBIRD_DATASOURCE ?? "analytics_events"
  };
}

export async function track<TEvent extends TinybirdEventName>(
  event: TEvent,
  payload: TinybirdPayloadMap[TEvent]
): Promise<void> {
  const { host, token, datasource } = tinybirdConfig();
  if (!token) {
    return;
  }
  const eventUrl = `${host}/v0/events?name=${encodeURIComponent(
    datasource
  )}&token=${encodeURIComponent(token)}`;
  const sanitizedPayload = sanitizeValue(payload) as Record<string, unknown>;
  const body = JSON.stringify({
    action: event,
    ...sanitizedPayload
  });
  await fetch(eventUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body
  });
}
