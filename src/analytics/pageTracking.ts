import { track } from "./tinybird";

const SESSION_KEY = "service-app-session";
const SESSION_WINDOW_MS = 30 * 60 * 1000;

interface SessionRecord {
  id: string;
  expiresAt: number;
}

function randomId(): string {
  return crypto.randomUUID();
}

function detectCountryFromTimezone(timezone: string): string {
  const [, country] = timezone.split("/");
  return country ?? "unknown";
}

function loadSessionRecord(): SessionRecord {
  const now = Date.now();
  const raw = localStorage.getItem(SESSION_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as SessionRecord;
    if (parsed.expiresAt > now) {
      return parsed;
    }
  }
  const next: SessionRecord = {
    id: randomId(),
    expiresAt: now + SESSION_WINDOW_MS
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  return next;
}

export function getCurrentSessionId(): string {
  const record = loadSessionRecord();
  return record.id;
}

export function trackPageHit(): void {
  void track("page_hit", {
    session_id: getCurrentSessionId(),
    pathname: window.location.pathname,
    href: window.location.href,
    referrer: document.referrer,
    locale: navigator.language,
    user_agent: navigator.userAgent,
    country_guess: detectCountryFromTimezone(
      Intl.DateTimeFormat().resolvedOptions().timeZone
    ),
    timestamp: new Date().toISOString()
  });
}

export function initializePageTracking(): void {
  trackPageHit();
  window.addEventListener("popstate", trackPageHit);
  window.addEventListener("hashchange", trackPageHit);
  const originalPushState = window.history.pushState;
  window.history.pushState = function pushStateOverride(...args) {
    originalPushState.apply(window.history, args);
    trackPageHit();
  };
}
