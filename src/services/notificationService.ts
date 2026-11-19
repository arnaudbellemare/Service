/**
 * Notification Service
 * 
 * Provides atomic operations for updating tickets/orders and sending notifications.
 * Uses Supabase Edge Function for server-side atomicity.
 */

import { supabase, isSupabaseConfigured } from "../lib/supabaseClient";
import type { Ticket } from "../types/supabase";

const EDGE_FUNCTION_URL = import.meta.env.VITE_SUPABASE_URL
  ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-notification`
  : undefined;

export interface SendTicketNotificationParams {
  ticketId: string;
  technicianName: string;
  scheduledAt: string;
  clientEmail: string;
  clientName: string;
  serviceType: string;
}

export interface NotificationResult {
  success: boolean;
  ticket?: Ticket;
  warning?: string;
  emailError?: string;
  message?: string;
}

/** Timeout in milliseconds for the edge function request */
const API_TIMEOUT_MS = 15_000;

/**
 * Atomically update a ticket and send notification to the client.
 * Uses Supabase Edge Function for server-side atomicity.
 * Falls back to client-side sequential operations if edge function is unavailable.
 */
export async function sendTicketNotificationAndUpdate(
  params: SendTicketNotificationParams
): Promise<NotificationResult> {
  // Validate inputs
  if (!params.ticketId || !params.technicianName || !params.scheduledAt || !params.clientEmail) {
    throw new Error("Missing required parameters");
  }
  
  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(params.clientEmail)) {
    throw new Error("Adresse courriel invalide.");
  }
  
  // Validate date is not in the past
  const scheduledDate = new Date(params.scheduledAt);
  const now = new Date();
  if (scheduledDate < now) {
    throw new Error("La date prévue doit être dans le futur.");
  }
  
  // If edge function URL is configured, use it
  if (EDGE_FUNCTION_URL && isSupabaseConfigured) {
    return sendViaEdgeFunction(params);
  }
  
  // Otherwise fall back to client-side operations
  return sendViaClientSide(params);
}

async function sendViaEdgeFunction(
  params: SendTicketNotificationParams
): Promise<NotificationResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  
  try {
    // Get current session for authentication
    const { data: { session } } = await supabase.auth.getSession();
    
    const response = await fetch(EDGE_FUNCTION_URL!, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": session?.access_token ? `Bearer ${session.access_token}` : ""
      },
      body: JSON.stringify(params),
      signal: controller.signal
    });
    
    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error || `Edge function error: ${response.status}`);
    }
    
    return {
      success: true,
      ticket: result.ticket,
      warning: result.warning,
      message: result.message
    };
    
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("La requête a expiré. Veuillez réessayer.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaClientSide(
  params: SendTicketNotificationParams
): Promise<NotificationResult> {
  // Import services dynamically to avoid circular dependencies
  const { updateTicket } = await import("./ticketsService");
  const { sendServiceRequestAccepted } = await import("./emailService");
  
  // Step 1: Update ticket
  let updatedTicket: Ticket;
  try {
    updatedTicket = await updateTicket(params.ticketId, {
      assigned_to: params.technicianName,
      due_date: params.scheduledAt,
      status: "in_progress"
    });
  } catch (error) {
    throw new Error("Échec de la mise à jour du ticket.");
  }
  
  // Step 2: Send email notification
  try {
    await sendServiceRequestAccepted({
      clientEmail: params.clientEmail,
      clientName: params.clientName,
      ticketId: params.ticketId,
      serviceType: params.serviceType,
      technicianName: params.technicianName,
      scheduledAt: params.scheduledAt
    });
    
    return {
      success: true,
      ticket: updatedTicket,
      message: "Ticket mis à jour et notification envoyée."
    };
    
  } catch (error) {
    // Return partial success - ticket was updated but email failed
    return {
      success: true,
      ticket: updatedTicket,
      warning: "Le ticket a été mis à jour, mais l'envoi du courriel a échoué.",
      emailError: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * Check if the notification edge function is available.
 */
export function isEdgeFunctionAvailable(): boolean {
  return !!EDGE_FUNCTION_URL && isSupabaseConfigured;
}
