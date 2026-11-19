import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useCurrentUser } from "../auth/hooks";
import { signOut } from "../auth/authService";
import { isOwnerRole, setDemoRole, useUserRole } from "../auth/useUserRole";
import { Button } from "../components/ui/Button";
import { UserGuideModal } from "../components/UserGuideModal";
import { useLocale } from "../i18n/LocaleProvider";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import {
  clearClientNotifications,
  CLIENT_NOTIFICATIONS_EVENT,
  listClientNotifications,
  markAllClientNotificationsRead,
  markClientNotificationRead,
  type ClientProfileNotification
} from "../services/clientProfileNotifications";

const THEME_STORAGE_KEY = "portal-theme";

type ThemeMode = "light" | "dark";

function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "dark" ? "dark" : "light";
}

export function AppLayout(): JSX.Element {
  const user = useCurrentUser();
  const { role } = useUserRole();
  const canAccessManager = isOwnerRole(role);
  const { language, setLanguage, t } = useLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme());
  const [guideOpen, setGuideOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<ClientProfileNotification[]>([]);
  const displayName =
    (user?.user_metadata.full_name as string | undefined) ??
    user?.email?.split("@")[0] ??
    t("Invite", "Guest");
  const logoutLabel = t("Deconnexion", "Logout");
  const portalLabel = canAccessManager
    ? t("Portail gestionnaire", "Manager portal")
    : t("Portail client", "Client portal");

  useEffect(() => {
    document.body.classList.toggle("theme-dark", theme === "dark");
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const syncNotifications = () => {
      setNotifications(listClientNotifications());
    };
    syncNotifications();
    window.addEventListener(CLIENT_NOTIFICATIONS_EVENT, syncNotifications);
    window.addEventListener("storage", syncNotifications);
    return () => {
      window.removeEventListener(CLIENT_NOTIFICATIONS_EVENT, syncNotifications);
      window.removeEventListener("storage", syncNotifications);
    };
  }, []);

  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  return (
    <div className="app-shell">
      <header className="crm-topbar">
        <div className="crm-topbar-left">
          <Link to="/" className="brand">
            <span className="brand-mark">
              <img src="/logo-velora.png" alt="Velora" />
            </span>
            <div>
              <h1>Gestion Velora</h1>
              <p>{portalLabel}</p>
            </div>
          </Link>
          <nav className="topbar-nav" aria-label="Navigation principale">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                isActive ? "home-link active" : "home-link"
              }
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <span>Home</span>
            </NavLink>
            {canAccessManager ? (
              <NavLink
                to="/gestion-projet"
                className={({ isActive }) =>
                  isActive ? "home-link active" : "home-link"
                }
              >
                <span>{t("Gestion Projet", "Project Manager")}</span>
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="crm-topbar-right">
          <button
            className="icon-pill"
            aria-label={theme === "dark" ? "Light mode" : "Dark mode"}
            onClick={() =>
              setTheme((current) => (current === "dark" ? "light" : "dark"))
            }
            type="button"
          >
            <span aria-hidden>{theme === "dark" ? "\u2600\uFE0F" : "\uD83C\uDF19"}</span>
          </button>
          <button
            className="lang-toggle"
            type="button"
            aria-label={t("Changer la langue", "Switch language")}
            onClick={() =>
              setLanguage((current) => (current === "fr" ? "en" : "fr"))
            }
          >
            <span>{language.toUpperCase()}</span>
          </button>
          {!isSupabaseConfigured ? (
            <button
              className="lang-toggle"
              type="button"
              aria-label={t("Basculer vue demo", "Toggle demo view")}
              onClick={() => setDemoRole(canAccessManager ? "client" : "admin")}
            >
              <span>{canAccessManager ? t("Mode Gestionnaire", "Manager Mode") : t("Mode Invite", "Guest Mode")}</span>
            </button>
          ) : null}
          <div className="notif-wrap">
          <button
            className="icon-pill notif-button"
            aria-label={t("Ouvrir notifications", "Open notifications")}
            onClick={() => setNotificationsOpen((current) => !current)}
            type="button"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="8" />
              <circle cx="12" cy="12" r="4" />
            </svg>
            {unreadCount > 0 ? <span className="notif-badge">{unreadCount}</span> : null}
          </button>
            {notificationsOpen ? (
              <div className="notif-popover">
                <div className="row spread notif-head">
                  <strong>{t("Profil client - Notifications", "Client profile - Notifications")}</strong>
                  <button
                    className="notif-link"
                    onClick={() => {
                      markAllClientNotificationsRead();
                    }}
                    type="button"
                  >
                    {t("Tout lire", "Mark all read")}
                  </button>
                </div>
                <div className="notif-list">
                  {notifications.length === 0 ? (
                    <p className="muted">{t("Aucune notification pour le moment.", "No notifications yet.")}</p>
                  ) : (
                    notifications.slice(0, 6).map((notification) => (
                      <button
                        key={notification.id}
                        className={`notif-item ${notification.readAt ? "" : "is-unread"}`}
                        onClick={() => markClientNotificationRead(notification.id)}
                        type="button"
                      >
                        <strong>{t(notification.titleFr, notification.titleEn)}</strong>
                        <p>{t(notification.messageFr, notification.messageEn)}</p>
                      </button>
                    ))
                  )}
                </div>
                <div className="row spread">
                  <span className="muted">{t("Visible cote client", "Visible to client side")}</span>
                  <button className="notif-link" onClick={() => clearClientNotifications()} type="button">
                    {t("Vider", "Clear")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <div className="user-chip">
            <span className="user-chip-avatar">{displayName[0]?.toUpperCase()}</span>
            <span>{displayName}</span>
          </div>
          <Button
            variant="secondary"
            onClick={() => void signOut()}
            disabled={!user}
            className="logout-btn"
          >
            <span>{logoutLabel}</span>
          </Button>
        </div>
      </header>

      <div className="guide-row">
        <button
          className="guide-button"
          type="button"
          onClick={() => setGuideOpen(true)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          {t("Guide d'utilisation", "User guide")}
        </button>
      </div>

      <main className="app-main">
        <Outlet />
      </main>

      <UserGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
