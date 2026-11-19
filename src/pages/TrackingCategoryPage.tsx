import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { useLocale } from "../i18n/LocaleProvider";
import {
  listTrackedOrders,
  type OrderTrackingRecord,
  type OrderTrackingStatus
} from "../services/ordersTrackingService";
import { listTickets } from "../services/ticketsService";
import type { Ticket } from "../types/supabase";

const trackingMeta = {
  tickets: {
    titleFr: "Suivi de Mes Tickets",
    titleEn: "My Ticket Tracking",
    subtitleFr: "Suivez vos demandes de service et incidents en cours.",
    subtitleEn: "Track service calls and incidents."
  },
  soumissions: {
    titleFr: "Suivi de Mes Soumissions",
    titleEn: "My Quote Tracking",
    subtitleFr: "Consultez l'évolution de vos demandes de soumission.",
    subtitleEn: "Track quote requests."
  },
  commandes: {
    titleFr: "Suivi de Mes Commandes",
    titleEn: "My Order Tracking",
    subtitleFr: "Surveillez vos commandes et leur statut de livraison.",
    subtitleEn: "Track orders and delivery status."
  },
  projets: {
    titleFr: "Suivi de Mes Projets",
    titleEn: "My Project Tracking",
    subtitleFr: "Visualisez les jalons et l'avancement de vos projets.",
    subtitleEn: "View project milestones and progress."
  },
  points: {
    titleFr: "Suivi de Mes Points",
    titleEn: "My Points Tracking",
    subtitleFr: "Consultez vos points fidélité et votre historique.",
    subtitleEn: "View loyalty points and history."
  }
} as const;

type TrackingCategoryId = keyof typeof trackingMeta;
type TrackingParams = {
  categoryId: string;
};

interface PointsHistoryItem {
  id: string;
  label: string;
  date: string;
  points: number;
}

const usePointsHistory = (t: (fr: string, en: string) => string): PointsHistoryItem[] => [
  { id: "p1", label: t("Commande #CMD-238491", "Order #CMD-238491"), date: "2026-02-02", points: 150 },
  { id: "p2", label: t("Projet Enticy Phase 1", "Enticy Project Phase 1"), date: "2026-01-24", points: 320 },
  { id: "p3", label: t("Bonus fidélité", "Loyalty bonus"), date: "2026-01-01", points: 75 }
];

const useOrderStatusLabels = (t: (fr: string, en: string) => string): Record<OrderTrackingStatus, string> => ({
  en_attente: t("En attente", "Pending"),
  en_preparation: t("En préparation", "Preparing"),
  expediee: t("Expédiée", "Shipped"),
  livree: t("Livré", "Delivered")
});

function isTrackingCategory(value: string): value is TrackingCategoryId {
  return value in trackingMeta;
}

function filterByCategory(categoryId: TrackingCategoryId, ticket: Ticket): boolean {
  const title = ticket.title.toLowerCase();
  const description = (ticket.description ?? "").toLowerCase();
  const bucket = `${title} ${description}`;
  switch (categoryId) {
    case "tickets":
      return !(
        bucket.includes("soumission") ||
        bucket.includes("commande") ||
        bucket.includes("boutique") ||
        bucket.includes("projet")
      );
    case "soumissions":
      return bucket.includes("soumission");
    case "commandes":
      return bucket.includes("commande") || bucket.includes("boutique");
    case "projets":
      return bucket.includes("projet");
    case "points":
      return false;
  }
}

export function TrackingCategoryPage(): JSX.Element {
  const { t, language } = useLocale();
  const { categoryId: rawCategoryId } = useParams<TrackingParams>();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<OrderTrackingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const categoryId = rawCategoryId ?? "";
  const isValid = isTrackingCategory(categoryId);
  const orderStatusLabels = useOrderStatusLabels(t);
  const pointsHistory = usePointsHistory(t);

  useEffect(() => {
    if (!isValid || categoryId === "points") {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    if (categoryId === "commandes") {
      void listTrackedOrders()
        .then((result) => setOrders(result))
        .finally(() => setIsLoading(false));
      return;
    }
    void listTickets()
      .then((result) => setTickets(result))
      .finally(() => setIsLoading(false));
  }, [categoryId, isValid]);

  const filteredTickets = useMemo(() => {
    if (!isValid || categoryId === "points" || categoryId === "commandes") {
      return [];
    }
    return tickets.filter((ticket) => filterByCategory(categoryId, ticket));
  }, [tickets, categoryId, isValid]);

  if (!isValid) {
    return (
      <Card className="stack">
        <h2>{t("Type de suivi inconnu", "Unknown tracking type")}</h2>
        <Link to="/suivi">{t("Retour au hub de suivi", "Back to tracking hub")}</Link>
      </Card>
    );
  }

  const meta = trackingMeta[categoryId];

  return (
    <section className="tracking-category stack">
      <div className="tracking-category-header">
        <Link className="tracking-menu-link" to="/suivi">
          ← {t("Menu", "Menu")}
        </Link>
        <h2>{t(meta.titleFr, meta.titleEn)}</h2>
        <p>{t(meta.subtitleFr, meta.subtitleEn)}</p>
      </div>

      {categoryId === "points" ? (
        <Card className="stack">
          <div className="points-kpi">
            <div>
              <span>{t("Points disponibles", "Available points")}</span>
              <strong>1 245</strong>
            </div>
            <div>
              <span>{t("Niveau", "Level")}</span>
              <strong>{t("Or", "Gold")}</strong>
            </div>
          </div>
          <div className="stack">
            {pointsHistory.map((item) => (
              <article className="tracking-row" key={item.id}>
                <div>
                  <strong>{item.label}</strong>
                  <p className="muted">{new Date(item.date).toLocaleDateString(language === "fr" ? "fr-CA" : "en-CA")}</p>
                </div>
                <span className="points-badge">+{item.points} {t("pts", "pts")}</span>
              </article>
            ))}
          </div>
        </Card>
      ) : categoryId === "commandes" ? (
        <Card className="stack">
          {isLoading ? (
            <p>{t("Chargement...", "Loading...")}</p>
          ) : orders.length === 0 ? (
            <p className="muted">
              {t(
                "Aucune commande dans cette catégorie pour le moment.",
                "No orders in this category yet."
              )}
            </p>
          ) : (
            orders.map((order) => (
              <article className="tracking-row" key={order.id}>
                <div>
                  <strong>{order.displayNumber}</strong>
                  <p className="muted">{order.clientName}</p>
                  <p className="muted">
                    {t("Créée le", "Created on")}{" "}
                    {new Date(order.createdAt).toLocaleDateString(language === "fr" ? "fr-CA" : "en-CA", {
                      day: "numeric",
                      month: "long",
                      year: "numeric"
                    })}
                  </p>
                </div>
                <div className="tracking-status">
                  <span className={`order-status order-status-${order.status}`}>
                    {orderStatusLabels[order.status]}
                  </span>
                  <Link to={`/suivi/commandes/${order.id}`}>
                    {t("Voir détail", "View detail")}
                  </Link>
                </div>
              </article>
            ))
          )}
        </Card>
      ) : (
        <Card className="stack">
          {isLoading ? (
            <p>{t("Chargement...", "Loading...")}</p>
          ) : filteredTickets.length === 0 ? (
            <p className="muted">
              {t(
                "Aucune demande dans cette catégorie pour le moment.",
                "No requests in this category yet."
              )}
            </p>
          ) : (
            filteredTickets.map((ticket) => (
              <article className="tracking-row" key={ticket.id}>
                <div>
                  <strong>{ticket.title}</strong>
                  <p className="muted">{ticket.customer_name}</p>
                </div>
                <div className="tracking-status">
                  <span className={`ticket-status ticket-status-${ticket.status}`}>
                    {ticket.status}
                  </span>
                  <Link to={`/tickets/${ticket.id}`}>{t("Ouvrir", "Open")}</Link>
                </div>
              </article>
            ))
          )}
        </Card>
      )}
    </section>
  );
}
