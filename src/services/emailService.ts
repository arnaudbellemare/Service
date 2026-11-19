/**
 * Email notification service.
 *
 * When VITE_EMAIL_API_URL is set, emails are sent via a POST request to that
 * endpoint (e.g. a Supabase Edge Function or any JSON API that accepts the
 * payload below).  When it is not set the service falls back to opening a
 * pre-filled `mailto:` link so the owner's own email client sends the message.
 */

const EMAIL_API_URL = import.meta.env.VITE_EMAIL_API_URL as string | undefined;

/** Timeout in milliseconds for the email API request. */
const API_TIMEOUT_MS = 10_000;

export interface ServiceRequestAcceptedParams {
  /** Recipient e-mail address (client) */
  clientEmail: string;
  clientName: string;
  ticketId: string;
  serviceType: string;
  technicianName: string;
  /** ISO-8601 date+time string for the scheduled appointment */
  scheduledAt: string;
}

export interface OrderConfirmedParams {
  /** Recipient e-mail address (client) */
  clientEmail: string;
  clientName: string;
  orderNumber: string;
  itemsSummary: string;
  expectedDelivery: string;
}

export interface QuotationApprovedParams {
  /** Recipient e-mail address (company / vendor) */
  companyEmail: string;
  companyName: string;
  quotationRef: string;
  approvedAt: string;
}

export interface QuoteProposalParams {
  clientEmail: string;
  clientName: string;
  requestId: string;
  proposedAmount: number;
  summary: string;
}

export interface EmergencyAlertParams {
  companyEmail: string;
  clientName: string;
  ticketId: string;
  requestedDate: string;
  overtimeRate: number;
  weekend: boolean;
  warning: string;
}

export interface EmergencyAlertParams {
  companyEmail: string;
  companyName: string;
  clientName: string;
  ticketId: string;
  requestedDate: string;
  overtimeRate: number;
  weekend: boolean;
  warning: string;
}

/** Result of a send operation — distinguishes API-sent from mailto-opened. */
export interface SendResult {
  /** "api" when sent via the configured endpoint, "mailto" for the fallback. */
  method: "api" | "mailto";
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function formatScheduledAt(iso: string): string {
  return new Date(iso).toLocaleString("fr-CA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function sendViaApi(payload: Record<string, unknown>): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetch(EMAIL_API_URL!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`Email API error: ${response.status}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

function sendViaMailto(to: string, subject: string, body: string): void {
  const uri =
    `mailto:${encodeURIComponent(to)}` +
    `?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`;
  window.open(uri, "_blank");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Notify the client that their service request has been accepted, a technician
 * has been assigned, and an appointment date/time has been set.
 */
export async function sendServiceRequestAccepted(
  params: ServiceRequestAcceptedParams
): Promise<SendResult> {
  if (!isValidEmail(params.clientEmail)) {
    throw new Error("Adresse courriel invalide.");
  }

  const formattedDate = formatScheduledAt(params.scheduledAt);

  const subject = `Votre demande de service a été acceptée — ${params.ticketId}`;

  const body = [
    `Bonjour ${params.clientName},`,
    ``,
    `Bonne nouvelle ! Votre demande de service (${params.ticketId} — ${params.serviceType}) a été acceptée.`,
    ``,
    `Un technicien a été assigné à votre dossier :`,
    `  Technicien : ${params.technicianName}`,
    `  Date et heure prévues : ${formattedDate}`,
    ``,
    `Si vous avez des questions, n'hésitez pas à nous contacter.`,
    ``,
    `Cordialement,`,
    `L'équipe Gestion Velora`
  ].join("\n");

  if (EMAIL_API_URL) {
    await sendViaApi({
      type: "service_request_accepted",
      to: params.clientEmail,
      subject,
      body,
      ticketId: params.ticketId,
      technicianName: params.technicianName,
      scheduledAt: params.scheduledAt
    });
    return { method: "api" };
  }

  sendViaMailto(params.clientEmail, subject, body);
  return { method: "mailto" };
}

/**
 * Notify the client that their order has been confirmed and is being processed,
 * with an expected delivery date/time.
 */
export async function sendOrderConfirmed(
  params: OrderConfirmedParams
): Promise<SendResult> {
  if (!isValidEmail(params.clientEmail)) {
    throw new Error("Adresse courriel invalide.");
  }

  const subject = `Votre commande a été confirmée — ${params.orderNumber}`;

  const body = [
    `Bonjour ${params.clientName},`,
    ``,
    `Votre commande ${params.orderNumber} a été confirmée et est en cours de traitement.`,
    ``,
    `Détails de la commande :`,
    `  ${params.itemsSummary}`,
    ``,
    `Livraison prévue : ${params.expectedDelivery}`,
    ``,
    `Vous pouvez suivre l'avancement de votre commande dans le portail Gestion Velora.`,
    ``,
    `Cordialement,`,
    `L'équipe Gestion Velora`
  ].join("\n");

  if (EMAIL_API_URL) {
    await sendViaApi({
      type: "order_confirmed",
      to: params.clientEmail,
      subject,
      body,
      orderNumber: params.orderNumber,
      expectedDelivery: params.expectedDelivery
    });
    return { method: "api" };
  }

  sendViaMailto(params.clientEmail, subject, body);
  return { method: "mailto" };
}

/**
 * Notify the vendor/company that their quotation has been approved.
 */
export async function sendQuotationApproved(
  params: QuotationApprovedParams
): Promise<SendResult> {
  if (!isValidEmail(params.companyEmail)) {
    throw new Error("Adresse courriel invalide.");
  }

  const approvedAt = new Date(params.approvedAt).toLocaleString("fr-CA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const subject = `Soumission approuvée — ${params.quotationRef}`;

  const body = [
    `Bonjour ${params.companyName},`,
    ``,
    `Votre soumission (${params.quotationRef}) a été approuvée.`,
    `Date d'approbation : ${approvedAt}`,
    ``,
    `Merci de préparer la suite des opérations selon les conditions soumises.`,
    ``,
    `Cordialement,`,
    `L'équipe Gestion Velora`
  ].join("\n");

  if (EMAIL_API_URL) {
    await sendViaApi({
      type: "quotation_approved",
      to: params.companyEmail,
      subject,
      body,
      quotationRef: params.quotationRef,
      approvedAt: params.approvedAt
    });
    return { method: "api" };
  }

  sendViaMailto(params.companyEmail, subject, body);
  return { method: "mailto" };
}

/**
 * Notify a client that a quotation has been prepared for their request.
 */
export async function sendQuoteProposal(
  params: QuoteProposalParams
): Promise<SendResult> {
  if (!isValidEmail(params.clientEmail)) {
    throw new Error("Adresse courriel invalide.");
  }

  const subject = `Votre soumission est prête — ${params.requestId}`;

  const body = [
    `Bonjour ${params.clientName},`,
    ``,
    `Votre demande de soumission (${params.requestId}) a été analysée.`,
    `Montant proposé : ${params.proposedAmount.toFixed(2)} $`,
    ``,
    `Détails :`,
    `${params.summary || "Aucun détail supplémentaire."}`,
    ``,
    `Merci de nous confirmer votre approbation pour démarrer les travaux.`,
    ``,
    `Cordialement,`,
    `L'équipe Gestion Velora`
  ].join("\n");

  if (EMAIL_API_URL) {
    await sendViaApi({
      type: "quote_proposal",
      to: params.clientEmail,
      subject,
      body,
      requestId: params.requestId,
      proposedAmount: params.proposedAmount
    });
    return { method: "api" };
  }

  sendViaMailto(params.clientEmail, subject, body);
  return { method: "mailto" };
}

export async function sendEmergencyAlert(
  params: EmergencyAlertParams
): Promise<SendResult> {
  if (!isValidEmail(params.companyEmail)) {
    throw new Error("Adresse courriel invalide.");
  }

  const subject = `URGENT: ${params.ticketId}`;

  const body = [
    `Bonjour,`,
    ``,
    `Une intervention urgente (${params.ticketId}) a ete demandee pour ${params.clientName}.`,
    `Date: ${params.requestedDate}`,
    `Frais horaire dépassent: ${params.overtimeRate.toFixed(2)} $/h`,
    `${params.weekend ? "Weekend: Oui" : "Weekend: Non"}`,
    ``,
    `${params.warning}`,
    ``,
    `Merci de répondre rapidement.`,
    ``,
    `Gestion Velora`
  ].join("\n");

  if (EMAIL_API_URL) {
    await sendViaApi({
      type: "emergency_alert",
      to: params.companyEmail,
      subject,
      body,
      ticketId: params.ticketId,
      requestedDate: params.requestedDate
    });
    return { method: "api" };
  }

  sendViaMailto(params.companyEmail, subject, body);
  return { method: "mailto" };
}
