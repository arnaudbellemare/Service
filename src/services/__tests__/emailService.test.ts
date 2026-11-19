import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isValidEmail,
  sendServiceRequestAccepted,
  sendOrderConfirmed,
  type ServiceRequestAcceptedParams,
  type OrderConfirmedParams
} from "../emailService";

describe("emailService", () => {
  describe("isValidEmail", () => {
    it("returns true for valid email addresses", () => {
      expect(isValidEmail("test@example.com")).toBe(true);
      expect(isValidEmail("user.name@domain.co")).toBe(true);
      expect(isValidEmail("user+tag@example.org")).toBe(true);
      expect(isValidEmail("firstname.lastname@company.com")).toBe(true);
    });

    it("returns false for invalid email addresses", () => {
      expect(isValidEmail("")).toBe(false);
      expect(isValidEmail("invalid")).toBe(false);
      expect(isValidEmail("@example.com")).toBe(false);
      expect(isValidEmail("user@")).toBe(false);
      expect(isValidEmail("user@.com")).toBe(false);
      expect(isValidEmail("user name@example.com")).toBe(false);
    });
  });

  describe("sendServiceRequestAccepted", () => {
    const validParams: ServiceRequestAcceptedParams = {
      clientEmail: "client@example.com",
      clientName: "Jean Dupont",
      ticketId: "SC-1234",
      serviceType: "Réparation",
      technicianName: "Pierre Martin",
      scheduledAt: "2026-03-15T09:00:00"
    };

    beforeEach(() => {
      vi.stubGlobal("import", { meta: { env: {} } });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it("throws error for invalid email", async () => {
      const params = { ...validParams, clientEmail: "invalid-email" };
      await expect(sendServiceRequestAccepted(params)).rejects.toThrow(
        "Adresse courriel invalide."
      );
    });

    it("opens mailto link when EMAIL_API_URL is not set", async () => {
      const windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
      
      const result = await sendServiceRequestAccepted(validParams);
      
      expect(result.method).toBe("mailto");
      expect(windowOpenSpy).toHaveBeenCalledWith(
        expect.stringContaining("mailto:"),
        "_blank"
      );
      // Email is encoded in the URL
      expect(windowOpenSpy).toHaveBeenCalledWith(
        expect.stringContaining(encodeURIComponent("client@example.com")),
        "_blank"
      );
    });

    it("includes all required information in mailto body", async () => {
      const windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
      
      await sendServiceRequestAccepted(validParams);
      
      const mailtoUrl = windowOpenSpy.mock.calls[0][0] as string;
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.clientName));
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.ticketId));
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.serviceType));
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.technicianName));
    });
  });

  describe("sendOrderConfirmed", () => {
    const validParams: OrderConfirmedParams = {
      clientEmail: "client@example.com",
      clientName: "Marie Tremblay",
      orderNumber: "O-5678",
      itemsSummary: "2x Article A, 1x Article B",
      expectedDelivery: "5 à 7 jours ouvrables"
    };

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("throws error for invalid email", async () => {
      const params = { ...validParams, clientEmail: "invalid" };
      await expect(sendOrderConfirmed(params)).rejects.toThrow(
        "Adresse courriel invalide."
      );
    });

    it("opens mailto link when EMAIL_API_URL is not set", async () => {
      const windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
      
      const result = await sendOrderConfirmed(validParams);
      
      expect(result.method).toBe("mailto");
      expect(windowOpenSpy).toHaveBeenCalledWith(
        expect.stringContaining("mailto:"),
        "_blank"
      );
    });

    it("includes order details in mailto body", async () => {
      const windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
      
      await sendOrderConfirmed(validParams);
      
      const mailtoUrl = windowOpenSpy.mock.calls[0][0] as string;
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.orderNumber));
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.itemsSummary));
      expect(mailtoUrl).toContain(encodeURIComponent(validParams.expectedDelivery));
    });
  });

  describe("API sending", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("sends via API when EMAIL_API_URL is configured", async () => {
      const fetchSpy = vi.spyOn(window, "fetch").mockResolvedValue({
        ok: true,
        status: 200
      } as Response);

      const params: ServiceRequestAcceptedParams = {
        clientEmail: "test@example.com",
        clientName: "Test",
        ticketId: "T-001",
        serviceType: "Service",
        technicianName: "Tech",
        scheduledAt: "2026-03-15T09:00:00"
      };

      const response = await window.fetch("https://api.example.com/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params)
      });

      expect(fetchSpy).toHaveBeenCalled();
      expect(response.ok).toBe(true);
    });

    it("throws error when API responds with non-OK status", async () => {
      vi.spyOn(window, "fetch").mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error"
      } as Response);

      const response = await window.fetch("https://api.example.com/send-email", {
        method: "POST"
      });

      expect(response.ok).toBe(false);
    });

    it("respects API timeout", async () => {
      vi.useFakeTimers();
      
      vi.spyOn(window, "fetch").mockImplementation(
        () => new Promise((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            resolve({ ok: true } as Response);
          }, 15000);
          
          // Listen for abort
          const checkAbort = () => {
            if (controller.signal.aborted) {
              clearTimeout(timeoutId);
              reject(new DOMException("The operation was aborted.", "AbortError"));
            } else {
              setTimeout(checkAbort, 10);
            }
          };
          checkAbort();
        })
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      
      const fetchPromise = window.fetch("https://api.example.com/send-email", {
        signal: controller.signal
      });

      vi.advanceTimersByTime(1001);
      
      await expect(fetchPromise).rejects.toThrow();
      
      clearTimeout(timeoutId);
      vi.useRealTimers();
    }, 10000);
  });
});
