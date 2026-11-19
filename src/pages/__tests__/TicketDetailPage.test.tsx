import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { TicketDetailPage } from "../TicketDetailPage";
import * as useUserRoleModule from "../../auth/useUserRole";
import * as ticketsServiceModule from "../../services/ticketsService";
import * as notificationServiceModule from "../../services/notificationService";
import type { Ticket } from "../../types/supabase";

// Mock the hooks and services
vi.mock("../../auth/useUserRole");
vi.mock("../../services/ticketsService");
vi.mock("../../services/notificationService");

const mockTicket: Ticket = {
  id: "SC-1234",
  title: "Test Service Call",
  description: "CLIENT:Test Client\nADRESSE:123 Test St\nVILLE:Montreal\nCamera issue",
  status: "new",
  priority: "high",
  customer_name: "Test Client",
  customer_email: "test@example.com",
  due_date: null,
  created_by: null,
  assigned_to: null,
  created_at: "2026-02-25T17:01:00-05:00",
  updated_at: "2026-02-25T17:22:00-05:00"
};

const renderWithRouter = (initialRoute = "/tickets/SC-1234") => {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Routes>
        <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
};

describe("TicketDetailPage - Owner Panel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default to owner role
    vi.mocked(useUserRoleModule.useUserRole).mockReturnValue({
      role: "admin",
      isLoading: false
    });
    vi.mocked(useUserRoleModule.isOwnerRole).mockReturnValue(true);
    
    // Mock ticket loading
    vi.mocked(ticketsServiceModule.getTicketById).mockResolvedValue(mockTicket);
    vi.mocked(ticketsServiceModule.listTicketComments).mockResolvedValue([]);
    
    // Mock notification service
    vi.mocked(notificationServiceModule.sendTicketNotificationAndUpdate).mockResolvedValue({
      success: true,
      message: "Notification sent"
    });
  });

  describe("Owner panel visibility", () => {
    it("shows owner panel for admin users", async () => {
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
    });

    it("hides owner panel for non-owner users", async () => {
      vi.mocked(useUserRoleModule.useUserRole).mockReturnValue({
        role: "client",
        isLoading: false
      });
      vi.mocked(useUserRoleModule.isOwnerRole).mockReturnValue(false);
      
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.queryByText("Actions propriétaire")).not.toBeInTheDocument();
      });
    });

    it("expands owner panel when clicked", async () => {
      const user = userEvent.setup();
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      const toggle = screen.getByText("Actions propriétaire");
      await user.click(toggle);
      
      expect(screen.getByText("Assigner un technicien & notifier le client")).toBeInTheDocument();
      expect(screen.getByLabelText(/Nom du technicien/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Courriel du client/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Date prévue/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Heure prévue/i)).toBeInTheDocument();
    });
  });

  describe("Form validation", () => {
    it("disables submit button when required fields are empty", async () => {
      const user = userEvent.setup();
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      const submitButton = screen.getByRole("button", {
        name: /Confirmer et notifier le client/i
      });
      
      expect(submitButton).toBeDisabled();
    });

    it("enables submit button when all fields are filled", async () => {
      const user = userEvent.setup();
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      await user.type(screen.getByLabelText(/Nom du technicien/i), "Jean Dupont");
      await user.type(screen.getByLabelText(/Courriel du client/i), "client@example.com");
      await user.type(screen.getByLabelText(/Date prévue/i), "2026-03-15");
      
      const submitButton = screen.getByRole("button", {
        name: /Confirmer et notifier le client/i
      });
      
      expect(submitButton).not.toBeDisabled();
    });
  });

  describe("Form submission", () => {
    it("calls notification service on submit", async () => {
      const user = userEvent.setup();
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      await user.type(screen.getByLabelText(/Nom du technicien/i), "Jean Dupont");
      await user.type(screen.getByLabelText(/Courriel du client/i), "client@example.com");
      await user.type(screen.getByLabelText(/Date prévue/i), "2026-03-15");
      
      const submitButton = screen.getByRole("button", {
        name: /Confirmer et notifier le client/i
      });
      await user.click(submitButton);
      
      await waitFor(() => {
        expect(notificationServiceModule.sendTicketNotificationAndUpdate).toHaveBeenCalled();
      });
    });

    it("shows success message after successful submission", async () => {
      const user = userEvent.setup();
      
      vi.mocked(notificationServiceModule.sendTicketNotificationAndUpdate).mockResolvedValue({
        success: true,
        message: "Notification sent successfully"
      });
      
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      await user.type(screen.getByLabelText(/Nom du technicien/i), "Jean Dupont");
      await user.type(screen.getByLabelText(/Courriel du client/i), "client@example.com");
      await user.type(screen.getByLabelText(/Date prévue/i), "2026-03-15");
      
      const submitButton = screen.getByRole("button", {
        name: /Confirmer et notifier le client/i
      });
      await user.click(submitButton);
      
      await waitFor(() => {
        expect(screen.getByText(/Notification envoyée avec succès/i)).toBeInTheDocument();
      });
    });

    it("prevents double submission while processing", async () => {
      const user = userEvent.setup();
      
      // Create a delayed promise to simulate processing
      let resolveNotification: (value: { success: boolean }) => void;
      const notificationPromise = new Promise<{ success: boolean }>((resolve) => {
        resolveNotification = resolve;
      });
      
      vi.mocked(notificationServiceModule.sendTicketNotificationAndUpdate).mockReturnValue(
        notificationPromise as Promise<notificationServiceModule.NotificationResult>
      );
      
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      await user.type(screen.getByLabelText(/Nom du technicien/i), "Jean Dupont");
      await user.type(screen.getByLabelText(/Courriel du client/i), "client@example.com");
      await user.type(screen.getByLabelText(/Date prévue/i), "2026-03-15");
      
      const submitButton = screen.getByRole("button", {
        name: /Confirmer et notifier le client/i
      });
      
      // Click multiple times rapidly
      await user.click(submitButton);
      await user.click(submitButton);
      await user.click(submitButton);
      
      // Should only call notification service once
      expect(notificationServiceModule.sendTicketNotificationAndUpdate).toHaveBeenCalledTimes(1);
      
      // Resolve to clean up
      resolveNotification!({ success: true });
    });
  });

  describe("Auto-populate email", () => {
    it("shows button to use email from ticket record", async () => {
      const user = userEvent.setup();
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      // Type a different email first
      await user.type(screen.getByLabelText(/Courriel du client/i), "other@example.com");
      
      // Should show button to use email from record
      expect(screen.getByText(/Utiliser.*du dossier/i)).toBeInTheDocument();
    });
  });

  describe("Date validation", () => {
    it("has min date attribute on date input", async () => {
      const user = userEvent.setup();
      renderWithRouter();
      
      await waitFor(() => {
        expect(screen.getByText("Actions propriétaire")).toBeInTheDocument();
      });
      
      await user.click(screen.getByText("Actions propriétaire"));
      
      const dateInput = screen.getByLabelText(/Date prévue/i);
      expect(dateInput).toHaveAttribute("type", "date");
      expect(dateInput).toHaveAttribute("min");
    });
  });
});
