import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from "web-vitals";
import { track } from "./tinybird";
import { getCurrentSessionId } from "./pageTracking";

type WebVitalName = "CLS" | "FCP" | "LCP" | "TTFB" | "INP";
type WebVitalRating = "good" | "needs-improvement" | "poor";

function sendMetric(metric: Metric): void {
  const allowed = new Set<WebVitalName>(["CLS", "FCP", "LCP", "TTFB", "INP"]);
  if (!allowed.has(metric.name as WebVitalName)) {
    return;
  }
  void track("web_vital", {
    session_id: getCurrentSessionId(),
    name: metric.name as WebVitalName,
    value: metric.value,
    rating: metric.rating as WebVitalRating,
    delta: metric.delta,
    id: metric.id,
    pathname: window.location.pathname,
    timestamp: new Date().toISOString()
  });
}

export function startWebVitalsTracking(): void {
  onCLS(sendMetric);
  onFCP(sendMetric);
  onINP(sendMetric);
  onLCP(sendMetric);
  onTTFB(sendMetric);
}
