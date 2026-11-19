import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { isOwnerRole, useUserRole } from "../auth/useUserRole";
import { useLocale } from "../i18n/LocaleProvider";
import {
  clearClientNotifications,
  CLIENT_NOTIFICATIONS_EVENT,
  listClientNotifications,
  markAllClientNotificationsRead,
  type ClientProfileNotification
} from "../services/clientProfileNotifications";

interface TrackingTile {
  id: "tickets" | "soumissions" | "commandes" | "projets" | "points";
  labelFr: string;
  labelEn: string;
  descriptionFr: string;
  descriptionEn: string;
  icon: string;
  image: string;
  fallbackImage: string;
}

const trackingTiles: TrackingTile[] = [
  {
    id: "tickets",
    labelFr: "Suivi de Mes Tickets",
    labelEn: "My Ticket Tracking",
    descriptionFr: "Suivi des appels de service et incidents",
    descriptionEn: "Track service calls and incidents",
    icon: "🎫",
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
    fallbackImage: "/images/fallbacks/tracking-tickets.svg"
  },
  {
    id: "soumissions",
    labelFr: "Suivi de Mes Soumissions",
    labelEn: "My Quote Tracking",
    descriptionFr: "État des soumissions: en attente, approuvées, complétées",
    descriptionEn: "Quote status: pending, approved, completed",
    icon: "🧾",
    image:
      "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=1200&q=80",
    fallbackImage: "/images/fallbacks/tracking-quotes.svg"
  },
  {
    id: "commandes",
    labelFr: "Suivi de Mes Commandes",
    labelEn: "My Order Tracking",
    descriptionFr: "Suivi des commandes boutique et livraisons",
    descriptionEn: "Track boutique orders and deliveries",
    icon: "🛍",
    image:
      "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80",
    fallbackImage: "/images/fallbacks/tracking-orders.svg"
  },
  {
    id: "projets",
    labelFr: "Suivi de Mes Projets",
    labelEn: "My Project Tracking",
    descriptionFr: "Progression des projets, visites et jalons",
    descriptionEn: "Project progress, visits, milestones",
    icon: "📋",
    image:
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
    fallbackImage: "/images/fallbacks/tracking-projects.svg"
  },
  {
    id: "points",
    labelFr: "Suivi de Mes Points",
    labelEn: "My Points Tracking",
    descriptionFr: "Points fidélité et progression du compte",
    descriptionEn: "Loyalty points and account progress",
    icon: "⭐",
    image:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80",
    fallbackImage: "/images/fallbacks/tracking-points.svg"
  }
];

export function TrackingHubPage(): JSX.Element {
  const { t } = useLocale();
  const { role } = useUserRole();
  const [notifications, setNotifications] = useState<ClientProfileNotification[]>([]);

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
  const showClientPanel = !isOwnerRole(role);

  return (
    <section className="tracking-page stack">
      <header className="tracking-hero">
        <Link to="/" className="tracking-menu-link">
          ← {t("Menu", "Menu")}
        </Link>
        <div className="tracking-hero-content">
          <h2>{t("Suivi de vos demandes", "Track your requests")}</h2>
        </div>
      </header>

      {showClientPanel ? (
        <section className="client-profile-card">
          <div className="row spread">
            <h3>{t("Profil client - Notifications", "Client profile - Notifications")}</h3>
            <span className={`client-profile-badge ${unreadCount > 0 ? "is-unread" : ""}`}>
              {unreadCount > 0
                ? t(`${unreadCount} non lue(s)`, `${unreadCount} unread`)
                : t("A jour", "Up to date")}
            </span>
          </div>
          <p className="muted">
            {t(
              "Les mises a jour faites par le gestionnaire apparaissent ici automatiquement.",
              "Manager updates appear here automatically."
            )}
          </p>
          <div className="client-profile-list">
            {notifications.length === 0 ? (
              <p className="muted">{t("Aucune notification pour le moment.", "No notifications yet.")}</p>
            ) : (
              notifications.slice(0, 5).map((notification) => (
                <article className="client-profile-item" key={notification.id}>
                  <strong>{t(notification.titleFr, notification.titleEn)}</strong>
                  <p>{t(notification.messageFr, notification.messageEn)}</p>
                </article>
              ))
            )}
          </div>
          <div className="row">
            <button className="tracking-menu-link" onClick={() => markAllClientNotificationsRead()} type="button">
              {t("Marquer tout lu", "Mark all read")}
            </button>
            <button className="tracking-menu-link" onClick={() => clearClientNotifications()} type="button">
              {t("Vider le profil", "Clear profile")}
            </button>
          </div>
        </section>
      ) : null}

      <div className="tracking-grid">
        {trackingTiles.map((tile) => (
          <Link
            key={tile.id}
            to={`/suivi/${tile.id}`}
            className="tracking-tile"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(10, 22, 31, 0.20), rgba(10, 22, 31, 0.78)), url(${tile.image})`
              + `, url(${tile.fallbackImage})`
            }}
          >
            <span className="tracking-tile-icon">{tile.icon}</span>
            <div className="tracking-tile-text">
              <strong>{t(tile.labelFr, tile.labelEn)}</strong>
              <p>{t(tile.descriptionFr, tile.descriptionEn)}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
