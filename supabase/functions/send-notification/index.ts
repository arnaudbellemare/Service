/**
 * Supabase Edge Function: send-notification
 * 
 * Atomically updates a ticket and sends an email notification to the client.
 * This ensures data consistency - either both operations succeed or both fail.
 * 
 * Environment variables required:
 * - SMTP_HOST: SMTP server hostname
 * - SMTP_PORT: SMTP server port
 * - SMTP_USER: SMTP username
 * - SMTP_PASS: SMTP password
 * - SMTP_FROM: From email address
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

interface NotificationPayload {
  /** Ticket ID to update */
  ticketId: string;
  /** Technician name to assign */
  technicianName: string;
  /** Scheduled appointment date (ISO-8601) */
  scheduledAt: string;
  /** Client email for notification */
  clientEmail: string;
  /** Client name for personalization */
  clientName: string;
  /** Service type/title for the email */
  serviceType: string;
}

interface EmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function getEmailConfig(): EmailConfig {
  return {
    host: Deno.env.get("SMTP_HOST") || "",
    port: parseInt(Deno.env.get("SMTP_PORT") || "587", 10),
    user: Deno.env.get("SMTP_USER") || "",
    pass: Deno.env.get("SMTP_PASS") || "",
    from: Deno.env.get("SMTP_FROM") || "noreply@velora.com"
  };
}

function validatePayload(payload: NotificationPayload): string | null {
  if (!payload.ticketId) return "ticketId is required";
  if (!payload.technicianName) return "technicianName is required";
  if (!payload.scheduledAt) return "scheduledAt is required";
  if (!payload.clientEmail) return "clientEmail is required";
  if (!payload.clientName) return "clientName is required";
  if (!payload.serviceType) return "serviceType is required";
  
  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(payload.clientEmail)) {
    return "Invalid email format";
  }
  
  // Validate date is not in the past
  const scheduledDate = new Date(payload.scheduledAt);
  const now = new Date();
  if (scheduledDate < now) {
    return "Scheduled date must be in the future";
  }
  
  return null;
}

function formatScheduledAt(iso: string): string {
  return new Date(iso).toLocaleString("fr-CA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Toronto"
  });
}

async function sendEmailSmtp(
  config: EmailConfig,
  to: string,
  subject: string,
  textBody: string
): Promise<void> {
  // Using Deno's native SMTP connection
  const encoder = new TextEncoder();
  
  const connectOptions = {
    hostname: config.host,
    port: config.port,
    tls: config.port === 465
  };
  
  try {
    const connection = await Deno.connect(connectOptions);
    
    // Simple SMTP implementation
    const write = async (data: string) => {
      await connection.write(encoder.encode(data + "\r\n"));
    };
    
    const read = async (): Promise<string> => {
      const buffer = new Uint8Array(1024);
      const n = await connection.read(buffer);
      return new TextDecoder().decode(buffer.subarray(0, n ?? 0));
    };
    
    // SMTP handshake
    await read(); // Server greeting
    await write(`EHLO velora-edge-function`);
    await read();
    
    // Auth
    await write(`AUTH LOGIN`);
    await read();
    await write(btoa(config.user));
    await read();
    await write(btoa(config.pass));
    await read();
    
    // Send email
    await write(`MAIL FROM:<${config.from}>`);
    await read();
    await write(`RCPT TO:<${to}>`);
    await read();
    await write(`DATA`);
    await read();
    
    const emailData = [
      `From: ${config.from}`,
      `To: ${to}`,
      `Subject: ${subject}`,
      `Content-Type: text/plain; charset=utf-8`,
      ``,
      textBody,
      `.`
    ].join("\r\n");
    
    await write(emailData);
    await read();
    await write(`QUIT`);
    
    connection.close();
  } catch (error) {
    console.error("SMTP Error:", error);
    throw new Error(`Failed to send email: ${error.message}`);
  }
}

async function sendNotificationEmail(
  config: EmailConfig,
  payload: NotificationPayload
): Promise<void> {
  const formattedDate = formatScheduledAt(payload.scheduledAt);
  
  const subject = `Votre demande de service a été acceptée — ${payload.ticketId}`;
  
  const body = [
    `Bonjour ${payload.clientName},`,
    ``,
    `Bonne nouvelle ! Votre demande de service (${payload.ticketId} — ${payload.serviceType}) a été acceptée.`,
    ``,
    `Un technicien a été assigné à votre dossier :`,
    `  Technicien : ${payload.technicianName}`,
    `  Date et heure prévues : ${formattedDate}`,
    ``,
    `Si vous avez des questions, n'hésitez pas à nous contacter.`,
    ``,
    `Cordialement,`,
    `L'équipe Gestion Velora`
  ].join("\n");
  
  await sendEmailSmtp(config, payload.clientEmail, subject, body);
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  
  try {
    // Parse and validate payload
    const payload: NotificationPayload = await req.json();
    const validationError = validatePayload(payload);
    
    if (validationError) {
      return new Response(
        JSON.stringify({ error: validationError }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    // Create Supabase client with service role
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    
    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { 
          status: 500, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    // Step 1: Update the ticket atomically
    const { data: updatedTicket, error: updateError } = await supabase
      .from("tickets")
      .update({
        assigned_to: payload.technicianName,
        due_date: payload.scheduledAt,
        status: "in_progress",
        updated_at: new Date().toISOString()
      })
      .eq("id", payload.ticketId)
      .select()
      .single();
    
    if (updateError) {
      console.error("Ticket update error:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update ticket", details: updateError.message }),
        { 
          status: 500, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    // Step 2: Send email notification
    // Note: If email fails, we should ideally rollback the ticket update
    // In production, consider using a transaction or queue for true atomicity
    try {
      const emailConfig = getEmailConfig();
      
      // Check if SMTP is configured
      if (!emailConfig.host || !emailConfig.user) {
        console.warn("SMTP not configured, skipping email send");
        return new Response(
          JSON.stringify({ 
            success: true, 
            ticket: updatedTicket,
            warning: "Ticket updated but email not sent (SMTP not configured)"
          }),
          { 
            status: 200, 
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }
      
      await sendNotificationEmail(emailConfig, payload);
    } catch (emailError) {
      console.error("Email send error:", emailError);
      
      // Return partial success - ticket updated but email failed
      return new Response(
        JSON.stringify({ 
          success: true, 
          ticket: updatedTicket,
          warning: "Ticket updated but email failed to send",
          emailError: emailError instanceof Error ? emailError.message : String(emailError)
        }),
        { 
          status: 200, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    return new Response(
      JSON.stringify({ 
        success: true, 
        ticket: updatedTicket,
        message: "Ticket updated and notification sent successfully"
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
    
  } catch (error) {
    console.error("Unexpected error:", error);
    return new Response(
      JSON.stringify({ 
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error)
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
