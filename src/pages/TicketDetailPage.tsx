import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import {
  addTicketComment,
  getTicketById,
  listTicketComments
} from "../services/ticketsService";
import {
  sendTicketNotificationAndUpdate,
  type NotificationResult
} from "../services/notificationService";
import { isOwnerRole, useUserRole } from "../auth/useUserRole";
import { useLocale } from "../i18n/LocaleProvider";
import type { Ticket, TicketComment } from "../types/supabase";

type TicketRouteParams = {
  ticketId: string;
};

type TicketTab = "details" | "messages" | "tasks" | "history";

interface ParsedTicketDetails {
  clientName: string;
  address: string;
  city: string;
  postalCode: string;
  startDate: string;
  endDate: string;
  problemLines: string[];
  contactName: string;
  contactPhone: string;
  instructions: string;
}

interface TaskItem {
  id: string;
  label: string;
  done: boolean;
}

const useTabLabelMap = (t: (fr: string, en: string) => string): Record<TicketTab, string> => ({
  details: t("Détails", "Details"),
  messages: t("Messages", "Messages"),
  tasks: t("Tâches", "Tasks"),
  history: t("Historique", "History")
});

const useStatusLabelMap = (t: (fr: string, en: string) => string): Record<Ticket["status"], string> => ({
  new: t("Ouvert", "Open"),
  in_progress: t("En cours", "In Progress"),
  blocked: t("Bloqué", "Blocked"),
  resolved: t("Fermé", "Closed")
});

const defaultDetails: ParsedTicketDetails = {
  clientName: "SDC Enticy",
  address: "1160 Mackay",
  city: "Montreal",
  postalCode: "H3G0G8",
  startDate: "-",
  endDate: "-",
  problemLines: [
    "Camera #6",
    "Elle qui donne sur le garage #2 ne fonctionne plus.",
    "En même temps vérifier tout les systèmes soit a jour et updater les codes des applications."
  ],
  contactName: "Arnaud Bellemare",
  contactPhone: "5147771731",
  instructions: "5480 - Pilier de béton dans l'entrée."
};

function parseTicketDetails(ticket: Ticket): ParsedTicketDetails {
  if (!ticket.description) {
    return {
      ...defaultDetails,
      clientName: ticket.customer_name || defaultDetails.clientName
    };
  }

  const taggedValues: Record<string, string> = {};
  const problemLines: string[] = [];
  for (const rawLine of ticket.description.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    const delimiterIndex = line.indexOf(":");
    if (delimiterIndex > 0) {
      const tag = line.slice(0, delimiterIndex).trim().toUpperCase();
      const value = line.slice(delimiterIndex + 1).trim();
      if (tag.length <= 24 && value) {
        taggedValues[tag] = value;
        continue;
      }
    }
    problemLines.push(line);
  }

  return {
    clientName:
      taggedValues.CLIENT || taggedValues.SDC || ticket.customer_name || "-",
    address: taggedValues.ADRESSE || defaultDetails.address,
    city: taggedValues.VILLE || defaultDetails.city,
    postalCode:
      taggedValues.CODE_POSTAL ||
      taggedValues.POSTAL ||
      defaultDetails.postalCode,
    startDate: taggedValues.DATE_DEBUT || "-",
    endDate: taggedValues.DATE_FIN || "-",
    problemLines: problemLines.length > 0 ? problemLines : defaultDetails.problemLines,
    contactName:
      taggedValues.CONTACT || taggedValues.CONTACT_SUR_SITE || defaultDetails.contactName,
    contactPhone:
      taggedValues.PHONE ||
      taggedValues.TELEPHONE ||
      taggedValues.CONTACT_PHONE ||
      defaultDetails.contactPhone,
    instructions: taggedValues.INSTRUCTIONS || defaultDetails.instructions
  };
}

function formatDateTime(dateValue: string): string {
  return new Date(dateValue).toLocaleString("fr-CA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

type NotifyStatus = "idle" | "sending" | "sent" | "sent-mailto" | "ticket-updated-email-failed" | "error";

export function TicketDetailPage(): JSX.Element {
  const { ticketId } = useParams<TicketRouteParams>();
  const navigate = useNavigate();
  const { role } = useUserRole();
  const { t } = useLocale();
  const canManage = isOwnerRole(role);

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [activeTab, setActiveTab] = useState<TicketTab>("details");
  const [taskInput, setTaskInput] = useState("");
  const [tasks, setTasks] = useState<TaskItem[]>([
    { id: "task-1", label: "Valider la caméra #6 sur place", done: false },
    { id: "task-2", label: "Vérifier versions systèmes/interphones", done: false },
    { id: "task-3", label: "Mettre à jour les codes d'application", done: false }
  ]);
  const [commentInput, setCommentInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  // Owner / admin notification panel
  const [ownerPanelOpen, setOwnerPanelOpen] = useState(false);
  const [technicianName, setTechnicianName] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [clientEmail, setClientEmail] = useState("");
  const [notifyStatus, setNotifyStatus] = useState<NotifyStatus>("idle");
  
  // Loading lock to prevent double-submission
  const isProcessingRef = useRef(false);
  
  // Get today's date for min date validation (YYYY-MM-DD format)
  const today = useMemo(() => new Date().toISOString().split("T")[0], []);
  
  // Labels
  const tabLabelMap = useTabLabelMap(t);
  const statusLabelMap = useStatusLabelMap(t);

  const loadTicket = async (id: string) => {
    const [ticketData, commentData] = await Promise.all([
      getTicketById(id),
      listTicketComments(id)
    ]);
    setTicket(ticketData);
    setComments(commentData);
  };

  useEffect(() => {
    if (!ticketId) {
      return;
    }
    setIsLoading(true);
    void loadTicket(ticketId).finally(() => setIsLoading(false));
  }, [ticketId]);
  
  // Auto-populate client email from ticket when panel opens
  useEffect(() => {
    if (ownerPanelOpen && ticket?.customer_email && !clientEmail) {
      setClientEmail(ticket.customer_email);
    }
  }, [ownerPanelOpen, ticket, clientEmail]);

  const handleAddComment = async () => {
    if (!ticket || !commentInput.trim()) {
      return;
    }
    setIsSending(true);
    try {
      const created = await addTicketComment(ticket.id, commentInput.trim());
      setComments((prev) => [...prev, created]);
      setCommentInput("");
    } finally {
      setIsSending(false);
    }
  };

  const handleAddTask = () => {
    if (!taskInput.trim()) {
      return;
    }
    setTasks((prev) => [
      ...prev,
      {
        id: `task-${crypto.randomUUID()}`,
        label: taskInput.trim(),
        done: false
      }
    ]);
    setTaskInput("");
  };

  const handleNotifyClient = async () => {
    // Prevent double-submission with loading lock
    if (isProcessingRef.current) {
      return;
    }
    
    if (!ticket || !clientEmail.trim() || !technicianName.trim() || !scheduledAt) {
      return;
    }
    
    // Validate date is not in the past
    const isoScheduled = `${scheduledAt}T${scheduledTime}:00`;
    const selectedDate = new Date(isoScheduled);
    const now = new Date();
    if (selectedDate < now) {
      setNotifyStatus("error");
      return;
    }

    isProcessingRef.current = true;
    setNotifyStatus("sending");

    try {
      const result: NotificationResult = await sendTicketNotificationAndUpdate({
        ticketId: ticket.id,
        technicianName: technicianName.trim(),
        scheduledAt: isoScheduled,
        clientEmail: clientEmail.trim(),
        clientName: ticket.customer_name,
        serviceType: ticket.title
      });
      
      // Update local ticket state
      if (result.ticket) {
        setTicket(result.ticket);
      }
      
      // Set appropriate status based on result
      if (result.warning) {
        setNotifyStatus("ticket-updated-email-failed");
      } else {
        setNotifyStatus("sent");
      }
      
    } catch (err) {
      console.error("[TicketDetailPage] Failed to send notification:", err);
      setNotifyStatus("error");
    } finally {
      isProcessingRef.current = false;
    }
  };

  const details = useMemo(() => {
    if (!ticket) {
      return defaultDetails;
    }
    return parseTicketDetails(ticket);
  }, [ticket]);

  const historyItems = useMemo(() => {
    if (!ticket) {
      return [];
    }
    const base = [
      {
        id: "created",
        title: "Ticket créé par Arnaud Bellemare",
        subtitle: `Pour le client: ${details.clientName}`,
        timestamp: ticket.created_at
      }
    ];
    return [
      ...base,
      ...comments.map((comment) => ({
        id: comment.id,
        title: "Message ajouté",
        subtitle: comment.body,
        timestamp: comment.created_at
      }))
    ];
  }, [comments, details.clientName, ticket]);

  const hasMessages = comments.length > 0;

  const renderTabContent = () => {
    if (!ticket) {
      return null;
    }

    if (activeTab === "details") {
      return (
        <div className="ticket-followup-cards stack">
          <Card className="stack">
            <h3>{t("Informations du client", "Customer Information")}</h3>
            <div className="service-grid-2">
              <div className="field">
                <label>Nom du client / SDC</label>
                <p>{details.clientName}</p>
              </div>
              <div className="field">
                <label>Adresse</label>
                <p>{details.address}</p>
              </div>
              <div className="field">
                <label>Ville</label>
                <p>{details.city}</p>
              </div>
              <div className="field">
                <label>Code postal</label>
                <p>{details.postalCode}</p>
              </div>
            </div>
          </Card>

          <Card className="stack">
            <h3>{t("Dates préférées", "Preferred Dates")}</h3>
            <div className="service-grid-2">
              <div className="field">
                <label>Date de début</label>
                <p>{details.startDate}</p>
              </div>
              <div className="field">
                <label>Date de fin</label>
                <p>{details.endDate}</p>
              </div>
            </div>
          </Card>

          <Card className="stack">
            <h3>{t("Description du problème", "Problem Description")}</h3>
            <div className="stack">
              {details.problemLines.map((line, index) => (
                <p key={`${index}-${line}`}>{line}</p>
              ))}
            </div>
          </Card>

          <Card className="stack">
            <h3>{t("Contact et instructions", "Contact & Instructions")}</h3>
            <div className="service-grid-2">
              <div className="field">
                <label>Contact sur site</label>
                <p>{details.contactName}</p>
              </div>
              <div className="field">
                <label>Téléphone du contact</label>
                <p>{details.contactPhone}</p>
              </div>
            </div>
            <div className="field">
              <label>{t("Instructions spéciales (code lockbox, intercom, etc.)", "Special Instructions (lockbox code, intercom, etc.)")}</label>
              <p>{details.instructions}</p>
            </div>
          </Card>

          <Card className="stack">
            <h3>{t("Informations du ticket", "Ticket Information")}</h3>
            <div className="service-grid-2">
              <div className="field">
                <label>{t("Créé le", "Created on")}</label>
                <p>{formatDateTime(ticket.created_at)}</p>
              </div>
              <div className="field">
                <label>{t("Mis à jour le", "Updated on")}</label>
                <p>{formatDateTime(ticket.updated_at)}</p>
              </div>
            </div>
          </Card>
        </div>
      );
    }

    if (activeTab === "messages") {
      return (
        <Card className="stack">
          <div className="ticket-messages-panel">
            {hasMessages ? (
              <div className="stack">
                {comments.map((comment) => (
                  <article key={comment.id} className="comment">
                    <p>{comment.body}</p>
                    <small>{formatDateTime(comment.created_at)}</small>
                  </article>
                ))}
              </div>
            ) : (
              <div className="ticket-empty-state">
                <p className="ticket-empty-icon">💬</p>
                <p>{t("Aucun message", "No messages")}</p>
              </div>
            )}
          </div>

          <div className="ticket-composer">
            <Input
              placeholder={t("Écrire un message...", "Write a message...")}
              value={commentInput}
              onChange={(event) => setCommentInput(event.target.value)}
            />
            <div className="ticket-composer-actions">
              <button className="icon-pill" type="button" aria-label={t("Photo", "Photo")}>
                📷
              </button>
              <button className="icon-pill" type="button" aria-label={t("Vidéo", "Video")}>
                🎥
              </button>
              <button className="icon-pill" type="button" aria-label={t("Micro", "Microphone")}>
                🎤
              </button>
              <Button
                onClick={() => void handleAddComment()}
                disabled={isSending || !commentInput.trim()}
              >
                {t("Envoyer", "Send")}
              </Button>
            </div>
          </div>
        </Card>
      );
    }

    if (activeTab === "tasks") {
      return (
        <Card className="stack">
          {tasks.length === 0 ? (
            <p className="muted">Aucune tâche</p>
          ) : (
            <div className="stack">
              {tasks.map((task) => (
                <label className="ticket-task-row" key={task.id}>
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() =>
                      setTasks((prev) =>
                        prev.map((item) =>
                          item.id === task.id ? { ...item, done: !item.done } : item
                        )
                      )
                    }
                  />
                  <span>{task.label}</span>
                </label>
              ))}
            </div>
          )}
          <div className="row">
            <Input
              placeholder={t("Ajouter une tâche", "Add a task")}
              value={taskInput}
              onChange={(event) => setTaskInput(event.target.value)}
            />
            <Button variant="secondary" onClick={handleAddTask}>
              {t("Ajouter", "Add")}
            </Button>
          </div>
        </Card>
      );
    }

    return (
      <Card className="stack">
        <div className="stack">
          {historyItems.map((item) => (
            <article key={item.id} className="ticket-history-row">
              <strong>{item.title}</strong>
              <p>{item.subtitle}</p>
              <small>{formatDateTime(item.timestamp)}</small>
            </article>
          ))}
        </div>
      </Card>
    );
  };

  if (!ticketId) {
    return <p>{t("Identifiant de ticket manquant dans la route.", "Ticket ID missing from route.")}</p>;
  }

  if (isLoading) {
    return <p>{t("Chargement du ticket...", "Loading ticket...")}</p>;
  }

  if (!ticket) {
    return (
      <Card className="stack">
        <h2>{t("Ticket introuvable", "Ticket not found")}</h2>
        <Button variant="secondary" onClick={() => navigate("/tickets")}>
          {t("Retour aux tickets", "Back to tickets")}
        </Button>
      </Card>
    );
  }

  return (
    <section className="ticket-followup-page stack">
      <div className="ticket-warning-banner">
        <strong>{t("Modification non disponible", "Modification not available")}</strong> - {t("Pour modifier ce ticket, veuillez contacter", "To modify this ticket, please contact")}{" "}
        <a href="mailto:info@gestionvelora.com">info@gestionvelora.com</a> {t("ou appeler notre service.", "or call our service.")}
      </div>

      <div className="ticket-followup-header row spread align-center">
        <div className="row align-center">
          <h2 className="ticket-followup-id">{ticket.id}</h2>
          <span className={`ticket-status ticket-status-${ticket.status}`}>
            {statusLabelMap[ticket.status]}
          </span>
        </div>
        <Button variant="ghost" onClick={() => navigate("/suivi/tickets")}>
          {t("Retour", "Back")}
        </Button>
      </div>

      <div className="ticket-tab-strip" role="tablist" aria-label="Sections du ticket">
        {(Object.keys(tabLabelMap) as TicketTab[]).map((tabKey) => (
          <button
            key={tabKey}
            type="button"
            className={activeTab === tabKey ? "ticket-tab is-active" : "ticket-tab"}
            onClick={() => setActiveTab(tabKey)}
            role="tab"
            aria-selected={activeTab === tabKey}
          >
            {tabLabelMap[tabKey]}
          </button>
        ))}
      </div>

      <div className="ticket-tab-panel" role="tabpanel">
        {renderTabContent()}
      </div>

      {/* ── Owner / admin action panel (role-gated) ─────────────────── */}
      {canManage && (
        <div className="owner-panel">
          <button
            type="button"
            className="owner-panel-toggle"
            onClick={() => setOwnerPanelOpen((prev) => !prev)}
            aria-expanded={ownerPanelOpen}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14" />
            </svg>
            {t("Actions propriétaire", "Owner actions")}
            <span className="owner-panel-chevron" aria-hidden>{ownerPanelOpen ? "▲" : "▼"}</span>
          </button>

          {ownerPanelOpen && (
            <Card className="stack owner-panel-body">
              <h3>{t("Assigner un technicien & notifier le client", "Assign technician & notify client")}</h3>
              <p className="muted" style={{ fontSize: "0.82rem" }}>
                {t("Une fois le technicien assigné et la date confirmée, le client recevra une notification par courriel.", "Once the technician is assigned and the date confirmed, the client will receive an email notification.")}
              </p>

              <div className="service-grid-2">
                <div className="field">
                  <label htmlFor="tech-name">{t("Nom du technicien", "Technician name")} *</label>
                  <Input
                    id="tech-name"
                    placeholder={t("Jean Dupont", "John Smith")}
                    value={technicianName}
                    onChange={(e) => setTechnicianName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="client-email">{t("Courriel du client", "Client email")} *</label>
                  <Input
                    id="client-email"
                    type="email"
                    placeholder={t("client@exemple.com", "client@example.com")}
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                  />
                  {ticket?.customer_email && clientEmail !== ticket.customer_email && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setClientEmail(ticket.customer_email || "")}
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
                      {t("Utiliser", "Use")} {ticket.customer_email} ({t("du dossier", "from record")})
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="scheduled-date">{t("Date prévue", "Scheduled date")} *</label>
                  <Input
                    id="scheduled-date"
                    type="date"
                    min={today}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="scheduled-time">{t("Heure prévue", "Scheduled time")} *</label>
                  <Input
                    id="scheduled-time"
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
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
              {notifyStatus === "ticket-updated-email-failed" && (
                <p className="feedback-error">
                  {t("Le ticket a été mis à jour, mais l'envoi du courriel a échoué. Veuillez réessayer l'envoi ou contacter le client manuellement.", "The ticket was updated, but email sending failed. Please retry or contact the client manually.")}
                </p>
              )}
              {notifyStatus === "error" && (
                <p className="feedback-error">
                  {t("Erreur lors de l'envoi. Vérifiez l'adresse courriel, la date (doit être future) et réessayez.", "Error sending. Check email address, date (must be future) and retry.")}
                </p>
              )}

              <div className="row">
                <Button
                  onClick={() => void handleNotifyClient()}
                  disabled={
                    notifyStatus === "sending" ||
                    isProcessingRef.current ||
                    !technicianName.trim() ||
                    !clientEmail.trim() ||
                    !scheduledAt
                  }
                >
                  {notifyStatus === "sending" ? t("Envoi en cours…", "Sending…") : t("Confirmer et notifier le client", "Confirm and notify client")}
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}
