import { jsPDF } from "jspdf";
import type { Ticket } from "../types/supabase";

export function generateTicketReport(ticket: Ticket): jsPDF {
  const doc = new jsPDF();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Service Ticket Report", 20, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  const lines = [
    `Ticket ID: ${ticket.id}`,
    `Title: ${ticket.title}`,
    `Customer: ${ticket.customer_name}`,
    `Status: ${ticket.status}`,
    `Priority: ${ticket.priority}`,
    `Due Date: ${ticket.due_date ?? "N/A"}`,
    `Created At: ${ticket.created_at}`,
    `Updated At: ${ticket.updated_at}`,
    `Description: ${ticket.description ?? "No description"}`
  ];

  let y = 34;
  for (const line of lines) {
    const wrapped = doc.splitTextToSize(line, 170);
    doc.text(wrapped, 20, y);
    y += 8 * wrapped.length;
  }
  return doc;
}
