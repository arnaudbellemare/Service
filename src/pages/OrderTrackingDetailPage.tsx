import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import {
  getTrackedOrderById,
  type OrderTrackingRecord,
  type OrderTrackingStatus
} from "../services/ordersTrackingService";
import {
  isValidEmail,
  sendOrderConfirmed,
  type SendResult
} from "../services/emailService";
import { isOwnerRole, useUserRole } from "../auth/useUserRole";
import { useLocale } from "../i18n/LocaleProvider";

type OrderDetailParams = {
  orderId: string;
};

const useStatusLabels = (t: (fr: string, en: string) => string): Record<OrderTrackingStatus, string> => ({
  en_attente: t("En attente", "Pending"),
  en_preparation: t("En préparation", "Preparing"),
  expediee: t("Expédiée", "Shipped"),
  livree: t("Livré", "Delivered")
});

function formatCad(value: number): string {
  return new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD"
  }).format(value);
}

type NotifyStatus = "idle" | "sending" | "sent" | "sent-mailto" | "error";

export function OrderTrackingDetailPage(): JSX.Element {
  const { orderId } = useParams<OrderDetailParams>();
  const { role } = useUserRole();
  const { t } = useLocale();
  const canManage = isOwnerRole(role);

  const [order, setOrder] = useState<OrderTrackingRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Owner notification panel
  const [notifyPanelOpen, setNotifyPanelOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [expectedDelivery, setExpectedDelivery] = useState("");
  const [notifyStatus, setNotifyStatus] = useState<NotifyStatus>("idle");
  
  // Status labels
  const statusLabels = useStatusLabels(t);
  
  // Loading lock to prevent double-submission
  const isProcessingRef = useRef(false);
  
  // Auto-populate email from order when panel opens
  useEffect(() => {
    if (notifyPanelOpen && order?.clientEmail && !notifyEmail) {
      setNotifyEmail(order.clientEmail);
    }
  }, [notifyPanelOpen, order, notifyEmail]);

  const handleNotifyOrderConfirmed = async () => {
    // Prevent double-submission
    if (isProcessingRef.current) {
      return;
    }
    
    if (!order || !notifyEmail.trim() || !expectedDelivery.trim()) return;

    if (!isValidEmail(notifyEmail.trim())) {
      setNotifyStatus("error");
      return;
    }

    isProcessingRef.current = true;
    setNotifyStatus("sending");

    let result: SendResult;
    try {
      const itemsSummary = order.items
        .map((item) => `${item.description} (x${item.quantity})`)
        .join(", ");
      result = await sendOrderConfirmed({
        clientEmail: notifyEmail.trim(),
        clientName: order.clientName,
        orderNumber: order.displayNumber,
        itemsSummary,
        expectedDelivery: expectedDelivery.trim()
      });
    } catch (err) {
      console.error("[OrderTrackingDetailPage] Email notification failed:", err);
      setNotifyStatus("error");
      return;
    }

    setNotifyStatus(result.method === "mailto" ? "sent-mailto" : "sent");
    isProcessingRef.current = false;
  };

  useEffect(() => {
    if (!orderId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    void getTrackedOrderById(orderId)
      .then((result) => setOrder(result))
      .finally(() => setIsLoading(false));
  }, [orderId]);

  const createdOn = useMemo(() => {
    if (!order) {
      return "";
    }
    return new Date(order.createdAt).toLocaleDateString("fr-CA", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }, [order]);

  if (isLoading) {
    return (
      <Card className="stack">
        <p>{t("Chargement...", "Loading...")}</p>
      </Card>
    );
  }

  if (!order) {
    return (
      <Card className="stack">
        <h2>{t("Commande introuvable", "Order not found")}</h2>
        <p className="muted">
          {t("Cette commande n'existe pas ou n'est plus disponible.", "This order does not exist or is no longer available.")}
        </p>
        <Link className="tracking-menu-link" to="/suivi/commandes">
          ← {t("Retour à mes commandes", "Back to my orders")}
        </Link>
      </Card>
    );
  }

  return (
    <section className="order-detail-page stack">
      <div className="tracking-category-header">
        <Link className="tracking-menu-link" to="/suivi/commandes">
          ← {t("Menu", "Menu")}
        </Link>
      </div>

      <Card className="stack">
        <div className="order-detail-header">
          <div className="order-detail-title">
            <h2>{order.displayNumber}</h2>
            <span className={`order-status order-status-${order.status}`}>
              {statusLabels[order.status]}
            </span>
          </div>
          <p className="muted">{t("Créée le", "Created on")} {createdOn}</p>
        </div>

        <p className="order-warning-box">
          {t("Pour annuler ou modifier cette commande, veuillez contacter Gestion Velora à", "To cancel or modify this order, please contact Gestion Velora at")}{" "}
          <a href="mailto:info@protecom.ca">info@protecom.ca</a> {t("ou au", "or at")}{" "}
          <a href="tel:+15143464207">514-346-4207</a>.
        </p>
      </Card>

      <Card className="stack">
        <h3>{t("Informations client", "Customer Information")}</h3>
        <div className="order-info-grid">
          <div>
            <p className="muted">{t("Client", "Customer")}</p>
            <strong>{order.clientName}</strong>
          </div>
          <div>
            <p className="muted">{t("Adresse", "Address")}</p>
            <strong>{order.address.street}</strong>
            <p className="muted">
              {order.address.city} · {order.address.postalCode}
            </p>
          </div>
        </div>
      </Card>

      <Card className="stack">
        <h3>{t("Détails de la commande", "Order Details")}</h3>
        {order.items.map((item) => (
          <article className="order-line-item" key={item.id}>
            <div>
              <p className="muted">{t("Description du produit", "Product Description")}</p>
              <strong>{item.description}</strong>
            </div>
            <div>
              <p className="muted">{t("Quantité", "Quantity")}</p>
              <strong className="order-qty-chip">{item.quantity}</strong>
            </div>
          </article>
        ))}

        <div className="order-delivery-row">
          <p className="muted">{t("Lieu de livraison", "Delivery Location")}</p>
          <span className="delivery-pill">
            <span aria-hidden>🚚</span>
            {order.deliveryMode === "client"
              ? t("Chez le client", "At client location")
              : t("Livrer au bureau", "Deliver to office")}
          </span>
        </div>

        <p className="delivery-banner">
          {t("Des frais de livraison sont applicables à cette commande.", "Delivery fees apply to this order.")}
        </p>

        <section className="cart-summary">
          <div className="summary-row">
            <span>{t("Sous-total", "Subtotal")}</span>
            <strong>{formatCad(order.subtotal)}</strong>
          </div>
          <div className="summary-row">
            <span>{t("Taxes (TPS+TVQ 14.975%)", "Taxes (GST+QST 14.975%)")}</span>
            <strong>{formatCad(order.taxes)}</strong>
          </div>
          <div className="summary-row total">
            <span>{t("Total", "Total")}</span>
            <strong>{formatCad(order.total)}</strong>
          </div>
        </section>
      </Card>

      {/* ── Owner / admin: confirm order and notify client (role-gated) ── */}
      {canManage && (
        <div className="owner-panel">
          <button
            type="button"
            className="owner-panel-toggle"
            onClick={() => setNotifyPanelOpen((prev) => !prev)}
            aria-expanded={notifyPanelOpen}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14" />
            </svg>
            {t("Actions propriétaire", "Owner actions")}
            <span className="owner-panel-chevron" aria-hidden>{notifyPanelOpen ? "▲" : "▼"}</span>
          </button>

          {notifyPanelOpen && (
            <Card className="stack owner-panel-body">
              <h3>{t("Commande confirmée — Notifier le client", "Order confirmed — Notify customer")}</h3>
              <p className="muted" style={{ fontSize: "0.82rem" }}>
                {t("Informez le client que la commande a été passée et indiquez la date de livraison prévue.", "Inform the customer that the order has been placed and indicate the expected delivery date.")}
              </p>

              <div className="service-grid-2">
                <div className="field">
                  <label htmlFor="notify-email">{t("Courriel du client", "Client email")} *</label>
                  <Input
                    id="notify-email"
                    type="email"
                    placeholder={t("client@exemple.com", "client@example.com")}
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                  />
                  {order?.clientEmail && notifyEmail !== order.clientEmail && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setNotifyEmail(order.clientEmail)}
                      style={{ 
                        fontSize: "0.75rem", 
                        marginTop: "0.25rem",
                        background: "none",
                        border: "none",
                        color: "#2d6a4f",
                        cursor: "pointer",
                        padding: 0
                      }}
                    >
                      {t("Utiliser", "Use")} {order.clientEmail} ({t("du dossier", "from record")})
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="expected-delivery">{t("Livraison prévue", "Expected delivery")} *</label>
                  <Input
                    id="expected-delivery"
                    placeholder={t("Ex: 5 à 7 jours ouvrables, ou 15 mars 2026", "Ex: 5-7 business days, or March 15, 2026")}
                    value={expectedDelivery}
                    onChange={(e) => setExpectedDelivery(e.target.value)}
                  />
                </div>
              </div>

              {notifyStatus === "sent" && (
                <p className="feedback-ok">{t("Notification envoyée avec succès.", "Notification sent successfully.")}</p>
              )}
              {notifyStatus === "sent-mailto" && (
                <p className="feedback-ok">
                  {t("Courriel prêt à envoyer — veuillez compléter l'envoi dans votre client de messagerie.", "Email ready to send — please complete sending in your email client.")}
                </p>
              )}
              {notifyStatus === "error" && (
                <p className="feedback-error">{t("Erreur lors de l'envoi. Vérifiez l'adresse courriel et réessayez.", "Error sending. Check email address and retry.")}</p>
              )}

              <div className="row">
                <Button
                  onClick={() => void handleNotifyOrderConfirmed()}
                  disabled={
                    notifyStatus === "sending" ||
                    isProcessingRef.current ||
                    !notifyEmail.trim() ||
                    !expectedDelivery.trim()
                  }
                >
                  {notifyStatus === "sending" ? t("Envoi en cours…", "Sending…") : t("Envoyer la notification au client", "Send notification to customer")}
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}
