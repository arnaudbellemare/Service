import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { initializePageTracking } from "./analytics/pageTracking";
import { startWebVitalsTracking } from "./analytics/webVitals";
import { AuthProvider } from "./auth/AuthProvider";
import { LocaleProvider } from "./i18n/LocaleProvider";
import "./styles/globals.css";

if (import.meta.env.PROD) {
  registerSW();
}
initializePageTracking();
startWebVitalsTracking();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <LocaleProvider>
    <AuthProvider>
      <App />
    </AuthProvider>
  </LocaleProvider>
);
