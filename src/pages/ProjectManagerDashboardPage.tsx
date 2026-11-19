import {useEffect, useMemo, useState} from "react";
import {Card} from "../components/ui/Card";
import {Button} from "../components/ui/Button";
import {Input} from "../components/ui/Input";
import {useLocale} from "../i18n/LocaleProvider";
import {createClientNotification} from "../services/clientProfileNotifications";
import {
  addClientQuotationToBank,
  addServiceCompanyUserToBank,
  listClientQuotationBank,
  listServiceCompanyUsersBank,
  type ClientQuotationRecord,
  type CompanyType,
  type ProjectSection,
  type ServiceCompanyUserRecord,
  type WorkType
} from "../services/projectManagerRegistry";
import {sendOrderConfirmed, sendQuotationApproved, sendQuoteProposal} from "../services/emailService";
import {addTicketComment, listTicketComments, listTickets, updateTicket} from "../services/ticketsService";
import {
  createOwnerAvailabilitySlot,
  deleteOwnerAvailabilitySlot,
  listOwnerAvailabilitySlots,
  type OwnerAvailabilitySlot
} from "../services/shopCatalogService";
import {
  getCompanyParameters,
  upsertCompanyParameters,
  type CompanyParametersRecord
} from "../services/companyParametersService";
import type {Ticket} from "../types/supabase";

interface ServiceRequest {
  id: string;
  site: string;
  category: string;
  priority: "High" | "Medium" | "Low";
  assignee: string;
  status: "New" | "Scheduled" | "In Progress" | "Completed";
}

interface QuoteOption {
  vendor: string;
  vendorEmail: string;
  price: number;
  etaDays: number;
  warrantyMonths: number;
  qualityScore: number;
}

interface ScheduleRow {
  technician: string;
  slots: string[];
}

interface OrderTimelineItem {
  time: string;
  eventFr: string;
  eventEn: string;
  ref: string;
}

interface ManagedUser {
  id: string;
  name: string;
  role: "client" | "technician" | "manager";
  status: "active" | "pending" | "disabled";
}

interface QuoteResponseRecord {
  ticketId: string;
  proposedAmount: number;
  summary: string;
  status: "draft" | "sent" | "approved" | "rejected";
  updatedAt: string;
}

interface OrderFulfillmentRecord {
  ticketId: string;
  expectedDelivery: string;
  summary: string;
  status: "queued" | "placed" | "delivered";
  updatedAt: string;
}
const QUOTE_RESPONSE_PREFIX = "PM_QUOTE_RESPONSE::";
const ORDER_FULFILLMENT_PREFIX = "PM_ORDER_FULFILLMENT::";

const initialOrderTimeline: OrderTimelineItem[] = [
  {time: "08:40", eventFr: "Bon de commande cree", eventEn: "Purchase order created", ref: "PO-9234"},
  {time: "08:44", eventFr: "Courriel envoye au fournisseur", eventEn: "Email sent to vendor", ref: "mail#7731"},
  {time: "09:10", eventFr: "Confirmation recue", eventEn: "Vendor confirmation received", ref: "Ack-1440"},
  {time: "11:25", eventFr: "Expedition en cours", eventEn: "Shipment in transit", ref: "TRK-33A9"}
];

const initialQuoteMatrix: QuoteOption[] = [
  {vendor: "Nord Equipement", vendorEmail: "soumissions@nordequipement.ca", price: 1840, etaDays: 2, warrantyMonths: 24, qualityScore: 8.4},
  {vendor: "Atlas Services", vendorEmail: "estimations@atlasservices.ca", price: 1710, etaDays: 4, warrantyMonths: 12, qualityScore: 7.3},
  {vendor: "Prime Field", vendorEmail: "quotes@primefield.ca", price: 1965, etaDays: 1, warrantyMonths: 36, qualityScore: 8.9}
];

const initialManagedUsers: ManagedUser[] = [
  {id: "mu-1", name: "Jean Tremblay", role: "client", status: "active"},
  {id: "mu-2", name: "Mia Chen", role: "technician", status: "active"},
  {id: "mu-3", name: "Alex Martin", role: "technician", status: "active"},
  {id: "mu-4", name: "Claire Dubois", role: "manager", status: "pending"}
];

function nextRole(role: ManagedUser["role"]): ManagedUser["role"] {
  if (role === "client") return "technician";
  if (role === "technician") return "manager";
  return "client";
}

function roleLabel(role: ManagedUser["role"], t: (fr: string, en: string) => string): string {
  if (role === "manager") return t("Gestionnaire", "Manager");
  if (role === "technician") return t("Technicien", "Technician");
  return t("Client", "Client");
}

function statusLabel(status: ManagedUser["status"], t: (fr: string, en: string) => string): string {
  if (status === "active") return t("Actif", "Active");
  if (status === "pending") return t("Invitation en attente", "Pending invite");
  return t("Desactive", "Disabled");
}

function companyTypeLabel(value: CompanyType, t: (fr: string, en: string) => string): string {
  if (value === "commercial") return t("Commercial", "Commercial");
  if (value === "industrial") return t("Industriel", "Industrial");
  if (value === "institutional") return t("Institutionnel", "Institutional");
  return t("Condo / residentiel", "Condo / residential");
}

function workTypeLabel(value: WorkType, t: (fr: string, en: string) => string): string {
  if (value === "electrical") return t("Electrique", "Electrical");
  if (value === "plumbing") return t("Plomberie", "Plumbing");
  if (value === "hvac") return t("CVAC", "HVAC");
  if (value === "renovation") return t("Renovation", "Renovation");
  return t("Maintenance", "Maintenance");
}

function sectionLabel(value: ProjectSection, t: (fr: string, en: string) => string): string {
  if (value === "lobby") return t("Hall", "Lobby");
  if (value === "parking") return t("Stationnement", "Parking");
  if (value === "roof") return t("Toiture", "Roof");
  if (value === "unit") return t("Unite", "Unit");
  return t("Aires communes", "Common areas");
}

function bankRoleLabel(
  value: ServiceCompanyUserRecord["role"],
  t: (fr: string, en: string) => string
): string {
  if (value === "manager") return t("Gestionnaire", "Manager");
  if (value === "technician") return t("Technicien", "Technician");
  return t("Coordonnateur", "Coordinator");
}

function quoteStatusLabel(
  value: ClientQuotationRecord["status"],
  t: (fr: string, en: string) => string
): string {
  if (value === "approved") return t("Approuvee", "Approved");
  if (value === "review") return t("En revue", "In review");
  if (value === "rejected") return t("Refusee", "Rejected");
  return t("Recue", "Received");
}

function quoteResponseStatusLabel(
  value: QuoteResponseRecord["status"] | undefined,
  t: (fr: string, en: string) => string
): string {
  if (value === "draft") return t("Brouillon", "Draft");
  if (value === "sent") return t("Envoyee", "Sent");
  if (value === "approved") return t("Approuvee", "Approved");
  if (value === "rejected") return t("Refusee", "Rejected");
  return t("Nouveau", "New");
}

function orderFulfillmentStatusLabel(
  value: OrderFulfillmentRecord["status"] | undefined,
  t: (fr: string, en: string) => string
): string {
  if (value === "queued") return t("En file", "Queued");
  if (value === "placed") return t("Commande placee", "Order placed");
  if (value === "delivered") return t("Livree", "Delivered");
  return t("Nouveau", "New");
}

const companyTypeOptions: CompanyType[] = ["condo", "commercial", "industrial", "institutional"];
const workTypeOptions: WorkType[] = ["electrical", "plumbing", "hvac", "renovation", "maintenance"];
const sectionOptions: ProjectSection[] = ["lobby", "parking", "roof", "unit", "common_areas"];

function formatTime(value: string | null, language: string): string {
  if (!value) {
    return "—";
  }
  try {
    return new Date(value).toLocaleTimeString(language === "fr" ? "fr-CA" : "en-CA", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
  } catch {
    return value;
  }
}

function formatScheduleSlot(ticket: Ticket, language: string): string {
  const timestamp = ticket.due_date ?? ticket.created_at ?? ticket.updated_at;
  const time = formatTime(timestamp ?? null, language);
  const label = ticket.title || ticket.id;
  return `${time} · ${label}`;
}

function mapTicketToServiceRequest(ticket: Ticket): ServiceRequest {
  const priorityMap: Record<Ticket["priority"], ServiceRequest["priority"]> = {
    low: "Low",
    medium: "Medium",
    high: "High",
    critical: "High"
  };
  const statusMap: Record<Ticket["status"], ServiceRequest["status"]> = {
    new: "New",
    in_progress: "In Progress",
    blocked: "Scheduled",
    resolved: "Completed"
  };

  return {
    id: ticket.id,
    site: ticket.customer_name,
    category: ticket.title,
    priority: priorityMap[ticket.priority],
    assignee: ticket.assigned_to ?? "Unassigned",
    status: statusMap[ticket.status]
  };
}

function isQuoteRequestTicket(ticket: Ticket): boolean {
  const title = ticket.title.toLowerCase();
  const description = (ticket.description ?? "").toLowerCase();
  return title.includes("soumission") || description.includes("demande de soumission");
}

function isOrderRequestTicket(ticket: Ticket): boolean {
  const title = ticket.title.toLowerCase();
  const description = (ticket.description ?? "").toLowerCase();
  return (
    title.includes("commande") ||
    title.includes("boutique") ||
    description.includes("commande")
  );
}

function parseQuoteResponseFromComment(body: string): QuoteResponseRecord | null {
  if (!body.startsWith(QUOTE_RESPONSE_PREFIX)) {
    return null;
  }
  const raw = body.slice(QUOTE_RESPONSE_PREFIX.length);
  try {
    const parsed = JSON.parse(raw) as QuoteResponseRecord;
    if (!parsed?.ticketId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseOrderFulfillmentFromComment(body: string): OrderFulfillmentRecord | null {
  if (!body.startsWith(ORDER_FULFILLMENT_PREFIX)) {
    return null;
  }
  const raw = body.slice(ORDER_FULFILLMENT_PREFIX.length);
  try {
    const parsed = JSON.parse(raw) as OrderFulfillmentRecord;
    if (!parsed?.ticketId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function normalizeDateOnly(value: string): string {
  return value.slice(0, 10);
}

function isDateBefore(a: string, b: string): boolean {
  return normalizeDateOnly(a) < normalizeDateOnly(b);
}

function findNextFreeDate(
  requestedDate: string,
  busyDates: Set<string>,
  minDate: string
): string {
  const base = isDateBefore(requestedDate, minDate) ? minDate : requestedDate;
  const cursor = new Date(`${normalizeDateOnly(base)}T00:00:00`);
  for (let i = 0; i < 60; i += 1) {
    const date = cursor.toISOString().slice(0, 10);
    if (!busyDates.has(date)) {
      return date;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return normalizeDateOnly(base);
}

function clampTime(value: string, min: string, max: string): string {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

export function ProjectManagerDashboardPage(): JSX.Element {
  const {t, language} = useLocale();
  const [searchTerm, setSearchTerm] = useState("");
  const [rawTickets, setRawTickets] = useState<Ticket[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [isRequestsLoading, setIsRequestsLoading] = useState(true);
  const [orderTimeline, setOrderTimeline] = useState<OrderTimelineItem[]>(initialOrderTimeline);
  const [users, setUsers] = useState<ManagedUser[]>(initialManagedUsers);
  const [newManagedUserName, setNewManagedUserName] = useState("");
  const [newManagedUserRole, setNewManagedUserRole] = useState<ManagedUser["role"]>("technician");
  const [assignRoleFilter, setAssignRoleFilter] = useState<ManagedUser["role"]>("technician");
  const [assignNameInput, setAssignNameInput] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [selectedQuoteVendor, setSelectedQuoteVendor] = useState("");
  const [approvedQuoteVendor, setApprovedQuoteVendor] = useState<string | null>(null);
  const [quoteResponses, setQuoteResponses] = useState<Record<string, QuoteResponseRecord>>({});
  const [orderFulfillments, setOrderFulfillments] = useState<Record<string, OrderFulfillmentRecord>>({});
  const [selectedQuoteRequestId, setSelectedQuoteRequestId] = useState("");
  const [selectedOrderRequestId, setSelectedOrderRequestId] = useState("");
  const [quoteProposalAmount, setQuoteProposalAmount] = useState("");
  const [quoteProposalSummary, setQuoteProposalSummary] = useState("");
  const [quoteProposalStatus, setQuoteProposalStatus] = useState<QuoteResponseRecord["status"]>("draft");
  const [orderExpectedDelivery, setOrderExpectedDelivery] = useState("");
  const [orderSummary, setOrderSummary] = useState("");
  const [orderStatus, setOrderStatus] = useState<OrderFulfillmentRecord["status"]>("placed");

  const [bankUsers, setBankUsers] = useState<ServiceCompanyUserRecord[]>([]);
  const [bankQuotes, setBankQuotes] = useState<ClientQuotationRecord[]>([]);

  const [bankUserName, setBankUserName] = useState("");
  const [bankUserEmail, setBankUserEmail] = useState("");
  const [bankUserRole, setBankUserRole] = useState<ServiceCompanyUserRecord["role"]>("technician");
  const [bankUserCompanyType, setBankUserCompanyType] = useState<CompanyType>("condo");
  const [bankUserWorkType, setBankUserWorkType] = useState<WorkType>("maintenance");
  const [bankUserSection, setBankUserSection] = useState<ProjectSection>("common_areas");

  const [quoteClientName, setQuoteClientName] = useState("");
  const [quoteClientEmail, setQuoteClientEmail] = useState("");
  const [quoteRef, setQuoteRef] = useState("");
  const [quoteAmount, setQuoteAmount] = useState("");
  const [quoteStatus, setQuoteStatus] = useState<ClientQuotationRecord["status"]>("received");
  const [quoteCompanyType, setQuoteCompanyType] = useState<CompanyType>("condo");
  const [quoteWorkType, setQuoteWorkType] = useState<WorkType>("maintenance");
  const [quoteSection, setQuoteSection] = useState<ProjectSection>("common_areas");

  const [filterCompanyType, setFilterCompanyType] = useState<CompanyType | "all">("all");
  const [filterWorkType, setFilterWorkType] = useState<WorkType | "all">("all");
  const [filterSection, setFilterSection] = useState<ProjectSection | "all">("all");
  const [filterCompanyName, setFilterCompanyName] = useState("");
  const [companyParams, setCompanyParams] = useState<CompanyParametersRecord | null>(null);
  const [officeHoursDescription, setOfficeHoursDescription] = useState("");
  const [officeOpenTime, setOfficeOpenTime] = useState("07:00");
  const [officeCloseTime, setOfficeCloseTime] = useState("18:00");
  const [technicianHourlyRate, setTechnicianHourlyRate] = useState("145");
  const [overtimeHourlyRate, setOvertimeHourlyRate] = useState("195");
  const [leadTimeParam, setLeadTimeParam] = useState("1");
  const [quoteBankOpen, setQuoteBankOpen] = useState(false);
  const [selectedBankQuoteId, setSelectedBankQuoteId] = useState<string | null>(null);
  const [availabilitySlots, setAvailabilitySlots] = useState<OwnerAvailabilitySlot[]>([]);
  const [slotDate, setSlotDate] = useState("");
  const [slotStart, setSlotStart] = useState("09:00");
  const [slotEnd, setSlotEnd] = useState("12:00");
  const [slotNote, setSlotNote] = useState("");
  const [fullAssignmentDates, setFullAssignmentDates] = useState<string[]>([]);

  const [feedback, setFeedback] = useState<{ok: boolean; message: string} | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadRequests = async (): Promise<void> => {
      setIsRequestsLoading(true);
      try {
        const tickets = await listTickets();
        if (cancelled) return;
        setRawTickets(tickets);
        const quoteTickets = tickets.filter((ticket) => isQuoteRequestTicket(ticket));
        const orderTickets = tickets.filter((ticket) => isOrderRequestTicket(ticket));
        const responseEntries = await Promise.all(
          quoteTickets.map(async (ticket) => {
            const comments = await listTicketComments(ticket.id);
            const parsed = comments
              .map((comment) => parseQuoteResponseFromComment(comment.body))
              .filter((value): value is QuoteResponseRecord => Boolean(value));
            const latest = parsed.sort(
              (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            )[0];
            return latest ? ([ticket.id, latest] as const) : null;
          })
        );
        const orderEntries = await Promise.all(
          orderTickets.map(async (ticket) => {
            const comments = await listTicketComments(ticket.id);
            const parsed = comments
              .map((comment) => parseOrderFulfillmentFromComment(comment.body))
              .filter((value): value is OrderFulfillmentRecord => Boolean(value));
            const latest = parsed.sort(
              (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            )[0];
            return latest ? ([ticket.id, latest] as const) : null;
          })
        );
        if (!cancelled) {
          const mappedResponses = Object.fromEntries(
            responseEntries.filter((entry): entry is readonly [string, QuoteResponseRecord] => entry !== null)
          );
          setQuoteResponses(mappedResponses);
          const mappedOrders = Object.fromEntries(
            orderEntries.filter((entry): entry is readonly [string, OrderFulfillmentRecord] => entry !== null)
          );
          setOrderFulfillments(mappedOrders);
        }
        const mapped = tickets
          .filter((ticket) => !isQuoteRequestTicket(ticket) && !isOrderRequestTicket(ticket))
          .map(mapTicketToServiceRequest);
        setRequests(mapped);
        setSelectedRequestId((current) => {
          if (current && mapped.some((request) => request.id === current)) {
            return current;
          }
          return mapped[0]?.id ?? "";
        });
      } catch (error) {
        if (cancelled) return;
        setFeedback({
          ok: false,
          message: t("Impossible de charger les demandes utilisateurs.", "Unable to load user requests.")
        });
      } finally {
        if (!cancelled) {
          setIsRequestsLoading(false);
        }
      }
    };
    void loadRequests();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const technicianCapacity = useMemo(
    () => Math.max(1, users.filter((user) => user.role === "technician" && user.status !== "disabled").length),
    [users]
  );

  useEffect(() => {
    const assignmentsByDate = new Map<string, number>();
    for (const ticket of rawTickets) {
      if (!ticket.assigned_to || ticket.status === "resolved" || !ticket.due_date) {
        continue;
      }
      const date = normalizeDateOnly(ticket.due_date);
      assignmentsByDate.set(date, (assignmentsByDate.get(date) ?? 0) + 1);
    }
    const fullDates = Array.from(assignmentsByDate.entries())
      .filter(([, count]) => count >= technicianCapacity)
      .map(([date]) => date)
      .sort();
    setFullAssignmentDates(fullDates);
  }, [rawTickets, technicianCapacity]);

  useEffect(() => {
    let cancelled = false;
    const loadAvailability = async (): Promise<void> => {
      try {
        const slots = await listOwnerAvailabilitySlots();
        if (cancelled) return;
        setAvailabilitySlots(
          [...slots].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
        );
      } catch (error) {
        if (cancelled) return;
        setFeedback({
          ok: false,
          message: t("Impossible de charger les disponibilites equipe.", "Unable to load team availability.")
        });
      }
    };
    void loadAvailability();
    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    const loadBanks = async (): Promise<void> => {
      try {
        const [usersBank, quotesBank] = await Promise.all([
          listServiceCompanyUsersBank(),
          listClientQuotationBank()
        ]);
        if (cancelled) return;
        setBankUsers(usersBank);
        setBankQuotes(quotesBank);
      } catch (error) {
        if (cancelled) return;
        setFeedback({
          ok: false,
          message: t("Impossible de charger les banques gestionnaire.", "Unable to load manager banks.")
        });
      }
    };
    void loadBanks();
    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    const loadParams = async (): Promise<void> => {
      try {
        const params = await getCompanyParameters();
        if (cancelled) return;
        setCompanyParams(params);
        setOfficeHoursDescription(params.officeHoursDescription);
        setOfficeOpenTime(params.officeOpenTime);
        setOfficeCloseTime(params.officeCloseTime);
        setTechnicianHourlyRate(String(params.technicianHourlyRate));
        setOvertimeHourlyRate(String(params.overtimeHourlyRate));
        setLeadTimeParam(String(params.leadTimeDays));
      } catch (error) {
        if (cancelled) return;
        setFeedback({
          ok: false,
          message: t("Impossible de charger les parametres.", "Unable to load parameters.")
        });
      }
    };
    void loadParams();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const selectedRequest = requests.find((request) => request.id === selectedRequestId) ?? requests[0];
  const quoteRequestTickets = useMemo(
    () => rawTickets.filter((ticket) => isQuoteRequestTicket(ticket)),
    [rawTickets]
  );
  const orderRequestTickets = useMemo(
    () => rawTickets.filter((ticket) => isOrderRequestTicket(ticket)),
    [rawTickets]
  );
  const selectedQuoteRequestTicket =
    quoteRequestTickets.find((ticket) => ticket.id === selectedQuoteRequestId) ?? quoteRequestTickets[0] ?? null;
  const selectedOrderRequestTicket =
    orderRequestTickets.find((ticket) => ticket.id === selectedOrderRequestId) ?? orderRequestTickets[0] ?? null;

  const filteredUsers = useMemo(
    () => users.filter((user) => user.name.toLowerCase().includes(searchTerm.trim().toLowerCase())),
    [searchTerm, users]
  );
  const assignableUsers = useMemo(
    () =>
      users.filter(
        (user) =>
          user.role === assignRoleFilter &&
          user.status !== "disabled"
      ),
    [assignRoleFilter, users]
  );

  const filteredBankUsers = useMemo(
    () =>
      bankUsers.filter((entry) =>
        (filterCompanyType === "all" || entry.companyType === filterCompanyType)
        && (filterWorkType === "all" || entry.workType === filterWorkType)
        && (filterSection === "all" || entry.projectSection === filterSection)
      ),
    [bankUsers, filterCompanyType, filterSection, filterWorkType]
  );

  const filteredBankQuotes = useMemo(
    () =>
      bankQuotes.filter((entry) =>
        (filterCompanyType === "all" || entry.companyType === filterCompanyType)
        && (filterWorkType === "all" || entry.workType === filterWorkType)
        && (filterSection === "all" || entry.projectSection === filterSection)
        && entry.clientName.toLowerCase().includes(filterCompanyName.trim().toLowerCase())
      ),
    [bankQuotes, filterCompanyName, filterCompanyType, filterSection, filterWorkType]
  );
  const selectedBankQuote = filteredBankQuotes.find((quote) => quote.id === selectedBankQuoteId) ?? filteredBankQuotes[0] ?? null;

  const bestQuote = useMemo(
    () =>
      initialQuoteMatrix.reduce((best, quote) => {
        const score = quote.qualityScore - quote.price / 1000 - quote.etaDays * 0.15 + quote.warrantyMonths * 0.01;
        const bestScore = best.qualityScore - best.price / 1000 - best.etaDays * 0.15 + best.warrantyMonths * 0.01;
        return score > bestScore ? quote : best;
      }, initialQuoteMatrix[0]),
    []
  );

  const selectedQuote =
    selectedQuoteVendor
      ? initialQuoteMatrix.find((quote) => quote.vendor === selectedQuoteVendor) ?? bestQuote
      : bestQuote;
  const modalFocusQuote = selectedBankQuote
    ? {
        title: selectedBankQuote.clientName,
        amount: `$${selectedBankQuote.amount.toFixed(0)}`,
        metric2LabelFr: "Statut",
        metric2LabelEn: "Status",
        metric2Value:
          selectedBankQuote.status === "approved"
            ? t("Approuvee", "Approved")
            : selectedBankQuote.status === "review"
              ? t("En revue", "In review")
              : selectedBankQuote.status === "rejected"
                ? t("Refusee", "Rejected")
                : t("Recue", "Received"),
        metric3LabelFr: "Type travaux",
        metric3LabelEn: "Work type",
        metric3Value: workTypeLabel(selectedBankQuote.workType, t),
        metric4LabelFr: "Section projet",
        metric4LabelEn: "Project section",
        metric4Value: sectionLabel(selectedBankQuote.projectSection, t)
      }
    : {
        title: selectedQuote.vendor,
        amount: `$${selectedQuote.price}`,
        metric2LabelFr: "Delai",
        metric2LabelEn: "ETA",
        metric2Value: `${selectedQuote.etaDays} ${t("jours", "days")}`,
        metric3LabelFr: "Garantie",
        metric3LabelEn: "Warranty",
        metric3Value: `${selectedQuote.warrantyMonths} ${t("mois", "months")}`,
        metric4LabelFr: "Qualite",
        metric4LabelEn: "Quality",
        metric4Value: `${selectedQuote.qualityScore}/10`
      };

  useEffect(() => {
    const nextId = selectedQuoteRequestTicket?.id ?? "";
    if (!nextId) {
      setSelectedQuoteRequestId("");
      setQuoteProposalAmount("");
      setQuoteProposalSummary("");
      setQuoteProposalStatus("draft");
      return;
    }

    if (!selectedQuoteRequestId || !quoteRequestTickets.some((ticket) => ticket.id === selectedQuoteRequestId)) {
      setSelectedQuoteRequestId(nextId);
    }

    const existing = quoteResponses[nextId];
    setQuoteProposalAmount(existing ? String(existing.proposedAmount) : "");
    setQuoteProposalSummary(existing?.summary ?? "");
    setQuoteProposalStatus(existing?.status ?? "draft");
  }, [quoteRequestTickets, quoteResponses, selectedQuoteRequestId, selectedQuoteRequestTicket]);

  useEffect(() => {
    const nextId = selectedOrderRequestTicket?.id ?? "";
    if (!nextId) {
      setSelectedOrderRequestId("");
      setOrderExpectedDelivery("");
      setOrderSummary("");
      setOrderStatus("placed");
      return;
    }

    if (!selectedOrderRequestId || !orderRequestTickets.some((ticket) => ticket.id === selectedOrderRequestId)) {
      setSelectedOrderRequestId(nextId);
    }

    const existing = orderFulfillments[nextId];
    setOrderExpectedDelivery(existing?.expectedDelivery ?? "");
    setOrderSummary(existing?.summary ?? "");
    setOrderStatus(existing?.status ?? "placed");
  }, [orderFulfillments, orderRequestTickets, selectedOrderRequestId, selectedOrderRequestTicket]);

  const technicianRoster = useMemo(() => {
    const roster = new Map<string, string>();
    users.forEach((user) => {
      if (user.role === "technician" && user.status !== "disabled") {
        roster.set(user.name, user.name);
      }
    });
    bankUsers.forEach((entry) => {
      if (entry.role === "technician") {
        roster.set(entry.name, entry.name);
      }
    });
    return Array.from(roster.values());
  }, [users, bankUsers]);

  const scheduleBoard = useMemo<ScheduleRow[]>(() => {
    return technicianRoster.map((technician) => {
      const slots = rawTickets
        .filter(
          (ticket) =>
            ticket.assigned_to === technician &&
            ticket.status !== "resolved" &&
            (ticket.due_date ?? ticket.created_at ?? ticket.updated_at)
        )
        .sort((a, b) => {
          const aKey = a.due_date ?? a.created_at ?? a.updated_at ?? "";
          const bKey = b.due_date ?? b.created_at ?? b.updated_at ?? "";
          return aKey.localeCompare(bKey);
        })
        .slice(0, 3)
        .map((ticket) => formatScheduleSlot(ticket, language));

      return {
        technician,
        slots: slots.length > 0 ? slots : [t("Aucun creneau", "No slots")]
      };
    });
  }, [rawTickets, technicianRoster, t, language]);

  const formatShortTime = (date: Date): string =>
    date.toLocaleTimeString(language === "fr" ? "fr-CA" : "en-CA", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });

  const handleAssignRequest = async (technician: string): Promise<void> => {
    if (!selectedRequest) {
      setFeedback({ok: false, message: t("Aucune demande selectionnee.", "No request selected.")});
      return;
    }

    try {
      const updated = await updateTicket(selectedRequest.id, {
        assigned_to: technician,
        status: "in_progress"
      });
      const mapped = mapTicketToServiceRequest(updated);
      setRequests((current) =>
        current.map((request) => (request.id === selectedRequest.id ? mapped : request))
      );
      setRawTickets((current) =>
        current.map((ticket) => (ticket.id === selectedRequest.id ? updated : ticket))
      );
    } catch (error) {
      setFeedback({
        ok: false,
        message: t("Echec de mise a jour de la demande.", "Failed to update request.")
      });
      return;
    }

    createClientNotification({
      type: "request",
      titleFr: `Intervention planifiee (${selectedRequest.id})`,
      titleEn: `Visit scheduled (${selectedRequest.id})`,
      messageFr: `Votre demande ${selectedRequest.id} a ete assignee a ${technician}.`,
      messageEn: `Your request ${selectedRequest.id} has been assigned to ${technician}.`
    });

    setFeedback({ok: true, message: t("Demande assignee et client notifie.", "Request assigned and client notified.")});
  };

  const handleAssignFromInput = (): void => {
    const selected = assignableUsers.find(
      (user) => user.name.toLowerCase() === assignNameInput.trim().toLowerCase()
    );

    if (!selected) {
      setFeedback({
        ok: false,
        message: t(
          "Selectionnez un nom valide depuis la liste a droite.",
          "Select a valid name from the role-based list."
        )
      });
      return;
    }

    void handleAssignRequest(selected.name);
  };

  const handleUnassignRequest = async (): Promise<void> => {
    if (!selectedRequest) {
      setFeedback({ok: false, message: t("Aucune demande selectionnee.", "No request selected.")});
      return;
    }

    if (selectedRequest.assignee === "Unassigned") {
      setFeedback({ok: false, message: t("Cette demande est deja non assignee.", "This request is already unassigned.")});
      return;
    }

    try {
      const updated = await updateTicket(selectedRequest.id, {
        assigned_to: null,
        status: "new"
      });
      const mapped = mapTicketToServiceRequest(updated);
      setRequests((current) =>
        current.map((request) => (request.id === selectedRequest.id ? mapped : request))
      );
      setRawTickets((current) =>
        current.map((ticket) => (ticket.id === selectedRequest.id ? updated : ticket))
      );
    } catch (error) {
      setFeedback({
        ok: false,
        message: t("Echec de desassignation de la demande.", "Failed to unassign request.")
      });
      return;
    }

    createClientNotification({
      type: "request",
      titleFr: `Affectation en attente (${selectedRequest.id})`,
      titleEn: `Assignment pending (${selectedRequest.id})`,
      messageFr: `La demande ${selectedRequest.id} est revenue en file d'attente pour replanification.`,
      messageEn: `Request ${selectedRequest.id} has been returned to the queue for rescheduling.`
    });

    setFeedback({ok: true, message: t("Demande desassignee et remise en attente.", "Request unassigned and moved back to queue.")});
  };

  const handleSendClientUpdate = (): void => {
    const now = new Date();
    const latestRef = orderTimeline[0]?.ref ?? "PO-0000";
    const nextRef = `UPD-${now.getTime().toString().slice(-5)}`;

    setOrderTimeline((current) => [
      {
        time: formatShortTime(now),
        eventFr: "Mise a jour client envoyee",
        eventEn: "Client update sent",
        ref: nextRef
      },
      ...current
    ]);

    createClientNotification({
      type: "order",
      titleFr: "Mise a jour de commande",
      titleEn: "Order progress update",
      messageFr: `Un nouveau suivi a ete publie pour votre commande (${latestRef}).`,
      messageEn: `A new tracking update has been posted for your order (${latestRef}).`
    });

    setFeedback({ok: true, message: t("Mise a jour client envoyee.", "Client update sent.")});
  };

  const handleApproveQuote = async (): Promise<void> => {
    setApprovedQuoteVendor(selectedQuote.vendor);

    createClientNotification({
      type: "quote",
      titleFr: "Soumission approuvee",
      titleEn: "Quote approved",
      messageFr: `La soumission de ${selectedQuote.vendor} a ete approuvee et passera en execution.`,
      messageEn: `The quote from ${selectedQuote.vendor} has been approved and will move to execution.`
    });

    try {
      const sendResult = await sendQuotationApproved({
        companyEmail: selectedQuote.vendorEmail,
        companyName: selectedQuote.vendor,
        quotationRef: selectedQuote.vendor,
        approvedAt: new Date().toISOString()
      });

      setFeedback({
        ok: true,
        message: t(
          `Soumission approuvee, client notifie et courriel envoye a ${selectedQuote.vendor} (${sendResult.method}).`,
          `Quotation approved, client notified, and email sent to ${selectedQuote.vendor} (${sendResult.method}).`
        )
      });
    } catch (error) {
      setFeedback({
        ok: false,
        message: t(
          "Soumission approuvee mais echec d'envoi du courriel au fournisseur.",
          "Quotation approved but failed to send vendor email."
        )
      });
    }
  };

  const handleSaveQuoteResponse = async (sendToClient: boolean): Promise<void> => {
    if (!selectedQuoteRequestTicket) {
      setFeedback({ok: false, message: t("Aucune demande de soumission selectionnee.", "No quote request selected.")});
      return;
    }

    const amount = Number(quoteProposalAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ok: false, message: t("Montant propose invalide.", "Invalid proposed amount.")});
      return;
    }

    const nextStatus: QuoteResponseRecord["status"] = sendToClient ? "sent" : quoteProposalStatus;
    const nextRecord: QuoteResponseRecord = {
      ticketId: selectedQuoteRequestTicket.id,
      proposedAmount: amount,
      summary: quoteProposalSummary.trim(),
      status: nextStatus,
      updatedAt: new Date().toISOString()
    };

    try {
      await addTicketComment(
        selectedQuoteRequestTicket.id,
        `${QUOTE_RESPONSE_PREFIX}${JSON.stringify(nextRecord)}`
      );
      setQuoteResponses((current) => ({
        ...current,
        [selectedQuoteRequestTicket.id]: nextRecord
      }));
      setQuoteProposalStatus(nextStatus);
    } catch (error) {
      setFeedback({ok: false, message: t("Impossible d'enregistrer la soumission.", "Unable to save quotation response.")});
      return;
    }

    if (!sendToClient) {
      setFeedback({ok: true, message: t("Brouillon de soumission enregistre.", "Quotation draft saved.")});
      return;
    }

    try {
      await updateTicket(selectedQuoteRequestTicket.id, {
        status: "in_progress"
      });
      setRawTickets((current) =>
        current.map((ticket) =>
          ticket.id === selectedQuoteRequestTicket.id ? {...ticket, status: "in_progress"} : ticket
        )
      );

      createClientNotification({
        type: "quote",
        titleFr: `Soumission preparee (${selectedQuoteRequestTicket.id})`,
        titleEn: `Quotation prepared (${selectedQuoteRequestTicket.id})`,
        messageFr: `Votre soumission est prete au montant de ${amount.toFixed(2)} $.`,
        messageEn: `Your quotation is ready with a proposed amount of $${amount.toFixed(2)}.`
      });

      if (selectedQuoteRequestTicket.customer_email) {
        await sendQuoteProposal({
          clientEmail: selectedQuoteRequestTicket.customer_email,
          clientName: selectedQuoteRequestTicket.customer_name,
          requestId: selectedQuoteRequestTicket.id,
          proposedAmount: amount,
          summary: quoteProposalSummary.trim()
        });
      }

      setFeedback({ok: true, message: t("Soumission envoyee au client.", "Quotation sent to client.")});
    } catch (error) {
      setFeedback({
        ok: false,
        message: t(
          "Soumission enregistree, mais echec lors de l'envoi au client.",
          "Quotation saved, but failed while sending to client."
        )
      });
    }
  };

  const handleProcessOrderRequest = async (): Promise<void> => {
    if (!selectedOrderRequestTicket) {
      setFeedback({ok: false, message: t("Aucune commande selectionnee.", "No order selected.")});
      return;
    }

    if (!orderExpectedDelivery) {
      setFeedback({ok: false, message: t("Date de livraison prevue requise.", "Expected delivery date is required.")});
      return;
    }

    const nextRecord: OrderFulfillmentRecord = {
      ticketId: selectedOrderRequestTicket.id,
      expectedDelivery: orderExpectedDelivery,
      summary: orderSummary.trim(),
      status: orderStatus,
      updatedAt: new Date().toISOString()
    };

    try {
      await addTicketComment(
        selectedOrderRequestTicket.id,
        `${ORDER_FULFILLMENT_PREFIX}${JSON.stringify(nextRecord)}`
      );
      setOrderFulfillments((current) => ({
        ...current,
        [selectedOrderRequestTicket.id]: nextRecord
      }));
    } catch (error) {
      setFeedback({ok: false, message: t("Impossible d'enregistrer la mise a jour commande.", "Unable to save order update.")});
      return;
    }

    try {
      const nextTicketStatus = orderStatus === "delivered" ? "resolved" : "in_progress";
      await updateTicket(selectedOrderRequestTicket.id, {
        status: nextTicketStatus,
        due_date: orderExpectedDelivery
      });
      setRawTickets((current) =>
        current.map((ticket) =>
          ticket.id === selectedOrderRequestTicket.id
            ? {...ticket, status: nextTicketStatus, due_date: orderExpectedDelivery}
            : ticket
        )
      );

      createClientNotification({
        type: "order",
        titleFr:
          orderStatus === "delivered"
            ? `Commande livree (${selectedOrderRequestTicket.id})`
            : `Commande prise en charge (${selectedOrderRequestTicket.id})`,
        titleEn:
          orderStatus === "delivered"
            ? `Order delivered (${selectedOrderRequestTicket.id})`
            : `Order being processed (${selectedOrderRequestTicket.id})`,
        messageFr:
          orderStatus === "delivered"
            ? `Votre commande est completee. Livraison confirmee: ${orderExpectedDelivery}.`
            : `Votre commande est en traitement. Livraison prevue: ${orderExpectedDelivery}.`,
        messageEn:
          orderStatus === "delivered"
            ? `Your order is complete. Delivery confirmed: ${orderExpectedDelivery}.`
            : `Your order is being processed. Expected delivery: ${orderExpectedDelivery}.`
      });

      if (selectedOrderRequestTicket.customer_email) {
        await sendOrderConfirmed({
          clientEmail: selectedOrderRequestTicket.customer_email,
          clientName: selectedOrderRequestTicket.customer_name,
          orderNumber: selectedOrderRequestTicket.id,
          itemsSummary: orderSummary.trim() || selectedOrderRequestTicket.title,
          expectedDelivery: orderExpectedDelivery
        });
      }

      setFeedback({
        ok: true,
        message:
          orderStatus === "delivered"
            ? t("Commande livree et client notifie.", "Order delivered and client notified.")
            : t("Commande traitee et client notifie.", "Order processed and client notified.")
      });
    } catch (error) {
      setFeedback({
        ok: false,
        message: t(
          "Mise a jour commande enregistree, mais l'envoi client a echoue.",
          "Order update saved, but client send failed."
        )
      });
    }
  };

  const handleToggleUserRole = (userId: string): void => {
    setUsers((current) => current.map((user) => (user.id === userId ? {...user, role: nextRole(user.role)} : user)));
    setFeedback({ok: true, message: t("Role utilisateur mis a jour.", "User role updated.")});
  };

  const handleToggleUserStatus = (userId: string): void => {
    setUsers((current) =>
      current.map((user) => (user.id === userId ? {...user, status: user.status === "disabled" ? "active" : "disabled"} : user))
    );
    setFeedback({ok: true, message: t("Statut utilisateur mis a jour.", "User status updated.")});
  };

  const handleAddManagedUser = (): void => {
    if (!newManagedUserName.trim()) {
      setFeedback({ok: false, message: t("Nom requis pour ajouter un membre.", "Name is required to add a member.")});
      return;
    }

    const created: ManagedUser = {
      id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `mu-${Date.now()}`,
      name: newManagedUserName.trim(),
      role: newManagedUserRole,
      status: "active"
    };

    setUsers((current) => [created, ...current]);
    setNewManagedUserName("");
    setNewManagedUserRole("technician");
    setFeedback({ok: true, message: t("Membre ajoute.", "Member added.")});
  };

  const handleDeleteManagedUser = (userId: string): void => {
    setUsers((current) => current.filter((user) => user.id !== userId));
    setFeedback({ok: true, message: t("Membre supprime.", "Member deleted.")});
  };

  const handleAddBankUser = async (): Promise<void> => {
    if (!bankUserName.trim() || !bankUserEmail.trim()) {
      setFeedback({ok: false, message: t("Nom et courriel requis pour ajouter un usager.", "Name and email are required to add a user.")});
      return;
    }

    let created: ServiceCompanyUserRecord;
    try {
      created = await addServiceCompanyUserToBank({
        name: bankUserName.trim(),
        email: bankUserEmail.trim(),
        role: bankUserRole,
        companyType: bankUserCompanyType,
        workType: bankUserWorkType,
        projectSection: bankUserSection
      });
    } catch (error) {
      setFeedback({ok: false, message: t("Impossible d'ajouter l'usager.", "Unable to add user.")});
      return;
    }

    setBankUsers((current) => [created, ...current.filter((entry) => entry.id !== created.id)]);
    setBankUserName("");
    setBankUserEmail("");
    setFeedback({ok: true, message: t("Usager ajoute dans la banque service.", "User added to service bank.")});
  };

  const handleAddClientQuote = async (): Promise<void> => {
    if (!quoteClientName.trim() || !quoteClientEmail.trim() || !quoteRef.trim() || !quoteAmount.trim()) {
      setFeedback({ok: false, message: t("Veuillez completer le client, la reference et le montant.", "Please complete client, reference, and amount.")});
      return;
    }

    const amount = Number(quoteAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ok: false, message: t("Montant invalide.", "Invalid amount.")});
      return;
    }

    let created: ClientQuotationRecord;
    try {
      created = await addClientQuotationToBank({
        clientName: quoteClientName.trim(),
        clientEmail: quoteClientEmail.trim(),
        quoteRef: quoteRef.trim(),
        amount,
        status: quoteStatus,
        companyType: quoteCompanyType,
        workType: quoteWorkType,
        projectSection: quoteSection
      });
    } catch (error) {
      setFeedback({ok: false, message: t("Impossible d'ajouter la soumission.", "Unable to add quotation.")});
      return;
    }

    setBankQuotes((current) => [created, ...current.filter((entry) => entry.id !== created.id)]);
    setSelectedBankQuoteId(created.id);
    setQuoteBankOpen(true);

    createClientNotification({
      type: "quote",
      titleFr: `Soumission recue (${created.quoteRef})`,
      titleEn: `Quote received (${created.quoteRef})`,
      messageFr: `Votre soumission a ete enregistree dans le suivi gestionnaire (${created.clientName}).`,
      messageEn: `Your quotation has been logged in manager tracking (${created.clientName}).`
    });

    setQuoteClientName("");
    setQuoteClientEmail("");
    setQuoteRef("");
    setQuoteAmount("");
    setQuoteStatus("received");
    setFeedback({ok: true, message: t("Soumission client ajoutee dans la banque.", "Client quotation added to the bank.")});
  };

  const handleAddAvailabilitySlot = async (): Promise<void> => {
    if (!slotDate || !slotStart || !slotEnd) {
      setFeedback({ok: false, message: t("Completez date/debut/fin pour le creneau.", "Complete date/start/end for the slot.")});
      return;
    }

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const minDate = tomorrow.toISOString().slice(0, 10);
    const busyDates = new Set(fullAssignmentDates);
    const adjustedDate = findNextFreeDate(slotDate, busyDates, minDate);
    const wasAdjusted = adjustedDate !== normalizeDateOnly(slotDate);

    const openTime = companyParams?.officeOpenTime ?? "07:00";
    const closeTime = companyParams?.officeCloseTime ?? "18:00";
    const sanitizedStart = clampTime(slotStart, openTime, closeTime);
    const sanitizedEnd = clampTime(slotEnd, sanitizedStart, closeTime);

    try {
      const created = await createOwnerAvailabilitySlot({
        date: adjustedDate,
        startTime: sanitizedStart,
        endTime: sanitizedEnd,
        note: slotNote.trim()
      });
      setAvailabilitySlots((current) =>
        [...current, created].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
      );
      setSlotDate("");
      setSlotNote("");
      createClientNotification({
        type: "system",
        titleFr: "Disponibilites equipe mises a jour",
        titleEn: "Team availability updated",
        messageFr: `Nouveau creneau ouvert le ${created.date} (${created.startTime}-${created.endTime}).`,
        messageEn: `New open slot on ${created.date} (${created.startTime}-${created.endTime}).`
      });
      setFeedback({
        ok: true,
        message: wasAdjusted
          ? t(
              `Creneau ajuste automatiquement au ${created.date} (date demandee indisponible).`,
              `Slot auto-adjusted to ${created.date} (requested date unavailable).`
            )
          : t("Creneau ajoute.", "Availability slot added.")
      });
    } catch (error) {
      setFeedback({ok: false, message: t("Echec ajout du creneau.", "Failed to add availability slot.")});
    }
  };

  const handleDeleteAvailabilitySlot = async (slotId: string): Promise<void> => {
    try {
      await deleteOwnerAvailabilitySlot(slotId);
      setAvailabilitySlots((current) => current.filter((slot) => slot.id !== slotId));
      createClientNotification({
        type: "system",
        titleFr: "Disponibilites equipe mises a jour",
        titleEn: "Team availability updated",
        messageFr: "Un creneau a ete retire du calendrier de disponibilites.",
        messageEn: "A slot has been removed from the availability calendar."
      });
      setFeedback({ok: true, message: t("Creneau retire.", "Availability slot removed.")});
    } catch (error) {
      setFeedback({ok: false, message: t("Echec suppression du creneau.", "Failed to remove availability slot.")});
    }
  };

  const handleSaveCompanyParameters = async (): Promise<void> => {
    const technicianHourly = Number(technicianHourlyRate);
    const overtimeHourly = Number(overtimeHourlyRate);
    const leadDays = Number(leadTimeParam);
    if (!officeHoursDescription.trim() || Number.isNaN(technicianHourly) || Number.isNaN(overtimeHourly) || Number.isNaN(leadDays)) {
      setFeedback({ok: false, message: t("Completez tous les champs numeriques et descriptifs.", "Complete all numeric and descriptive fields.")});
      return;
    }

    try {
      const saved = await upsertCompanyParameters({
        officeHoursDescription: officeHoursDescription.trim(),
        officeOpenTime,
        officeCloseTime,
        technicianHourlyRate: technicianHourly,
        overtimeHourlyRate: overtimeHourly,
        leadTimeDays: Math.max(0, Math.ceil(leadDays))
      });
      setCompanyParams(saved);
      setFeedback({ok: true, message: t("Parametres enregistres.", "Parameters saved.")});
    } catch (error) {
      setFeedback({ok: false, message: t("Impossible d'enregistrer les parametres.", "Unable to save parameters.")});
    }
  };

  return (
    <section className="pm-page stack">
      <header className="pm-header">
        <h2>{t("Tableau de bord gestionnaire projet", "Project manager dashboard")}</h2>
        <p>{t("Vue operationnelle complete pour piloter demandes, equipes, commandes, soumissions et utilisateurs.", "End-to-end operational view to run requests, teams, orders, quotations, and users.")}</p>
        {feedback ? <p className={feedback.ok ? "feedback-ok" : "feedback-error"}>{feedback.message}</p> : null}
      </header>

      <div className="pm-kpi-grid">
        <Card><h3>{t("Demandes ouvertes", "Open requests")}</h3><strong>{requests.filter((request) => request.status !== "Completed").length}</strong></Card>
        <Card><h3>{t("Interventions aujourd'hui", "Jobs today")}</h3><strong>{requests.filter((request) => request.status === "Scheduled" || request.status === "In Progress").length}</strong></Card>
        <Card><h3>{t("Commandes en transit", "Orders in transit")}</h3><strong>{orderTimeline.length}</strong></Card>
        <Card><h3>{t("Soumissions en revue", "Quotes under review")}</h3><strong>{approvedQuoteVendor ? 0 : 1}</strong></Card>
      </div>

      <div className="pm-grid-two">
        <Card className="stack pm-request-card">
          <h3>{t("Gestion des demandes de service", "Service request management")}</h3>
          <div className="pm-table">
            <div className="pm-table-head">
              <span>ID</span><span>{t("Site", "Site")}</span><span>{t("Categorie", "Category")}</span><span>{t("Priorite", "Priority")}</span><span>{t("Affectation", "Assignment")}</span>
            </div>
            {isRequestsLoading ? (
              <div className="pm-table-row">
                <span>{t("Chargement...", "Loading...")}</span>
                <span>-</span>
                <span>-</span>
                <span>-</span>
                <span>-</span>
              </div>
            ) : requests.length === 0 ? (
              <div className="pm-table-row">
                <span>{t("Aucune demande", "No requests")}</span>
                <span>-</span>
                <span>-</span>
                <span>-</span>
                <span>-</span>
              </div>
            ) : (
              requests.map((request) => (
                <button key={request.id} className={`pm-table-row ${selectedRequestId === request.id ? "is-selected" : ""}`} onClick={() => setSelectedRequestId(request.id)} type="button">
                  <span>{request.id}</span>
                  <span>{request.site}</span>
                  <span>{request.category}</span>
                  <span>{request.priority}</span>
                  <span>{request.assignee}</span>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card className="stack">
          <h3>{t("Planification et assignation", "Scheduling and dispatch")}</h3>
          <p className="pm-meta">
            {t("Demande selectionnee", "Selected request")}: <strong>{selectedRequest?.id ?? "-"}</strong> {selectedRequest ? `- ${selectedRequest.category}` : ""}
          </p>
          <div className="pm-assign-picker">
            <select
              className="input"
              value={assignRoleFilter}
              onChange={(event) => {
                setAssignRoleFilter(event.target.value as ManagedUser["role"]);
                setAssignNameInput("");
              }}
            >
              <option value="technician">{t("Technicien", "Technician")}</option>
              <option value="manager">{t("Gestionnaire", "Manager")}</option>
              <option value="client">{t("Client", "Client")}</option>
            </select>
            <Input
              value={assignNameInput}
              onChange={(event) => setAssignNameInput(event.target.value)}
              placeholder={t("Ecrire un nom a assigner", "Type a name to assign")}
              list="pm-assignable-users"
            />
            <datalist id="pm-assignable-users">
              {assignableUsers.map((user) => (
                <option key={user.id} value={user.name} />
              ))}
            </datalist>
            <Button onClick={handleAssignFromInput}>
              {t("Assigner la selection", "Assign selected")}
            </Button>
          </div>
          <div className="row">
            <Button variant="ghost" onClick={() => void handleUnassignRequest()}>
              {t("Desassigner la demande", "Unassign request")}
            </Button>
          </div>
          <div className="pm-scheduler-grid">
            {scheduleBoard.map((tech) => (
              <div key={tech.technician} className="pm-scheduler-col">
                <h4>{tech.technician}</h4>
                {tech.slots.map((slot, index) => (
                  <span key={`${tech.technician}-${index}`} className="pm-slot">
                    {slot}
                  </span>
                ))}
                <Button onClick={() => void handleAssignRequest(tech.technician)}>{t("Assigner", "Assign")}</Button>
              </div>
            ))}
          </div>
          <p className="pm-meta">
            {companyParams
              ? `${t("Heures bureau", "Office hours")}: ${companyParams.officeOpenTime} – ${companyParams.officeCloseTime}`
              : t("Heures bureau non definies", "Office hours not set")}
          </p>
          <h4>{t("Disponibilites equipe (calendrier)", "Team availability (calendar)")}</h4>
          <div className="pm-bank-form-grid">
            <label className="field">
              <span>{t("Date", "Date")}</span>
              <Input type="date" value={slotDate} onChange={(event) => setSlotDate(event.target.value)} />
              {fullAssignmentDates.length > 0 ? (
                <small className="muted">
                  {t("Dates completement chargees", "Fully booked dates")}: {fullAssignmentDates.slice(0, 6).join(", ")}
                </small>
              ) : null}
            </label>
            <label className="field">
              <span>{t("Debut", "Start")}</span>
              <Input type="time" value={slotStart} onChange={(event) => setSlotStart(event.target.value)} />
            </label>
            <label className="field">
              <span>{t("Fin", "End")}</span>
              <Input type="time" value={slotEnd} onChange={(event) => setSlotEnd(event.target.value)} />
            </label>
            <label className="field">
              <span>{t("Note", "Note")}</span>
              <Input value={slotNote} onChange={(event) => setSlotNote(event.target.value)} placeholder={t("Optionnel", "Optional")} />
            </label>
          </div>
          <div className="row">
            <Button onClick={() => void handleAddAvailabilitySlot()}>{t("Ajouter creneau", "Add slot")}</Button>
          </div>
          <div className="pm-bank-table pm-bank-table-compact">
            <div className="pm-bank-table-head">
              <span>{t("Date", "Date")}</span><span>{t("Debut", "Start")}</span><span>{t("Fin", "End")}</span><span>{t("Note", "Note")}</span><span>{t("Action", "Action")}</span>
            </div>
            {availabilitySlots.length === 0 ? (
              <div className="pm-bank-table-row">
                <span>{t("Aucun creneau", "No slots")}</span><span>-</span><span>-</span><span>-</span><span>-</span>
              </div>
            ) : (
              availabilitySlots.map((slot) => (
                <div key={slot.id} className="pm-bank-table-row">
                  <span>{slot.date}</span>
                  <span>{slot.startTime}</span>
                  <span>{slot.endTime}</span>
                  <span>{slot.note || "-"}</span>
                  <Button variant="ghost" onClick={() => void handleDeleteAvailabilitySlot(slot.id)}>{t("Retirer", "Remove")}</Button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card className="stack">
        <div className="row spread">
          <h3>{t("Demandes de soumission clients", "Client quote requests")}</h3>
          <span className="muted">
            {t("A traiter", "To process")}: <strong>{quoteRequestTickets.length}</strong>
          </span>
        </div>
        <div className="pm-bank-table">
          <div className="pm-bank-table-head">
            <span>{t("Ticket", "Ticket")}</span><span>{t("Client", "Client")}</span><span>{t("Projet", "Project")}</span><span>{t("Priorite", "Priority")}</span><span>{t("Statut devis", "Quote status")}</span>
          </div>
          {quoteRequestTickets.length === 0 ? (
            <div className="pm-bank-table-row">
              <span>{t("Aucune demande de soumission", "No quote requests")}</span>
              <span>-</span>
              <span>-</span>
              <span>-</span>
              <span>-</span>
            </div>
          ) : (
            quoteRequestTickets.map((ticket) => (
              <button
                key={ticket.id}
                className={`pm-bank-table-row ${selectedQuoteRequestTicket?.id === ticket.id ? "is-selected" : ""}`}
                type="button"
                onClick={() => setSelectedQuoteRequestId(ticket.id)}
              >
                <span>{ticket.id}</span>
                <span>{ticket.customer_name}</span>
                <span>{ticket.title}</span>
                <span>{ticket.priority}</span>
                <span>{quoteResponseStatusLabel(quoteResponses[ticket.id]?.status, t)}</span>
              </button>
            ))
          )}
        </div>
        {selectedQuoteRequestTicket ? (
          <div className="pm-quote-request-editor">
            <h4>{t("Preparation de la soumission", "Prepare quotation response")}: {selectedQuoteRequestTicket.id}</h4>
            <div className="pm-bank-form-grid">
              <label className="field">
                <span>{t("Montant propose ($)", "Proposed amount ($)")}</span>
                <Input
                  value={quoteProposalAmount}
                  onChange={(event) => setQuoteProposalAmount(event.target.value)}
                  placeholder="0.00"
                />
              </label>
              <label className="field">
                <span>{t("Statut interne", "Internal status")}</span>
                <select className="input" value={quoteProposalStatus} onChange={(event) => setQuoteProposalStatus(event.target.value as QuoteResponseRecord["status"])}>
                  <option value="draft">{t("Brouillon", "Draft")}</option>
                  <option value="sent">{t("Envoyee", "Sent")}</option>
                  <option value="approved">{t("Approuvee", "Approved")}</option>
                  <option value="rejected">{t("Refusee", "Rejected")}</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>{t("Details et conditions", "Details and conditions")}</span>
              <textarea
                className="input pm-quote-textarea"
                rows={4}
                value={quoteProposalSummary}
                onChange={(event) => setQuoteProposalSummary(event.target.value)}
                placeholder={t("Decrivez ce qui est inclus dans la soumission.", "Describe what is included in this quotation.")}
              />
            </label>
            <div className="row">
              <Button variant="secondary" onClick={() => void handleSaveQuoteResponse(false)}>
                {t("Sauvegarder brouillon", "Save draft")}
              </Button>
              <Button onClick={() => void handleSaveQuoteResponse(true)}>
                {t("Envoyer au client", "Send to client")}
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Card className="stack">
        <div className="row spread">
          <h3>{t("Commandes clients a traiter", "Client orders to process")}</h3>
          <span className="muted">
            {t("A traiter", "To process")}: <strong>{orderRequestTickets.length}</strong>
          </span>
        </div>
        <div className="pm-bank-table">
          <div className="pm-bank-table-head">
            <span>{t("Ticket", "Ticket")}</span><span>{t("Client", "Client")}</span><span>{t("Commande", "Order")}</span><span>{t("Etat", "State")}</span><span>{t("Livraison prevue", "Expected delivery")}</span>
          </div>
          {orderRequestTickets.length === 0 ? (
            <div className="pm-bank-table-row">
              <span>{t("Aucune commande client", "No client orders")}</span>
              <span>-</span>
              <span>-</span>
              <span>-</span>
              <span>-</span>
            </div>
          ) : (
            orderRequestTickets.map((ticket) => (
              <button
                key={ticket.id}
                className={`pm-bank-table-row ${selectedOrderRequestTicket?.id === ticket.id ? "is-selected" : ""}`}
                onClick={() => setSelectedOrderRequestId(ticket.id)}
                type="button"
              >
                <span>{ticket.id}</span>
                <span>{ticket.customer_name}</span>
                <span>{ticket.title}</span>
                <span>{orderFulfillmentStatusLabel(orderFulfillments[ticket.id]?.status, t)}</span>
                <span>{orderFulfillments[ticket.id]?.expectedDelivery ?? ticket.due_date ?? "-"}</span>
              </button>
            ))
          )}
        </div>
        {selectedOrderRequestTicket ? (
          <div className="pm-quote-request-editor">
            <h4>{t("Mise a jour commande", "Order update")}: {selectedOrderRequestTicket.id}</h4>
            <div className="pm-bank-form-grid">
              <label className="field">
                <span>{t("Date de livraison prevue", "Expected delivery date")}</span>
                <Input type="date" value={orderExpectedDelivery} onChange={(event) => setOrderExpectedDelivery(event.target.value)} />
              </label>
              <label className="field">
                <span>{t("Statut commande", "Order status")}</span>
                <select className="input" value={orderStatus} onChange={(event) => setOrderStatus(event.target.value as OrderFulfillmentRecord["status"])}>
                  <option value="queued">{t("En file", "Queued")}</option>
                  <option value="placed">{t("Commande placee", "Order placed")}</option>
                  <option value="delivered">{t("Livree", "Delivered")}</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>{t("Resume commande", "Order summary")}</span>
              <textarea
                className="input pm-quote-textarea"
                rows={3}
                value={orderSummary}
                onChange={(event) => setOrderSummary(event.target.value)}
                placeholder={t("Precisez ce qui a ete commande et les etapes.", "Specify what was ordered and the next steps.")}
              />
            </label>
            <div className="row">
              <Button onClick={() => void handleProcessOrderRequest()}>
                {t("Placer commande et notifier client", "Place order and notify client")}
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="pm-grid-two">
        <Card className="stack">
          <h3>{t("Suivi commande + notifications", "Order tracking + notifications")}</h3>
          <div className="pm-timeline">
            {orderTimeline.map((item) => (
              <div key={item.ref} className="pm-timeline-row">
                <span className="pm-time">{item.time}</span>
                <div>
                  <p>{t(item.eventFr, item.eventEn)}</p>
                  <small>{item.ref}</small>
                </div>
              </div>
            ))}
          </div>
          <div className="row">
            <Button onClick={handleSendClientUpdate}>{t("Envoyer mise a jour client", "Send client update")}</Button>
            <Button variant="secondary">{t("Exporter journal", "Export log")}</Button>
          </div>
        </Card>

        <Card className="stack">
          <h3>{t("Comparatif des soumissions", "Quotation comparison")}</h3>
          <div className="pm-quote-grid">
            {initialQuoteMatrix.map((quote) => (
              <button
                key={quote.vendor}
                className={`pm-quote-card ${quote.vendor === selectedQuoteVendor ? "is-selected" : ""}`}
                type="button"
                onClick={() => setSelectedQuoteVendor(quote.vendor)}
              >
                <h4>{quote.vendor}</h4>
                <p>{t("Prix", "Price")}: ${quote.price}</p>
                <p>{t("Delai", "ETA")}: {quote.etaDays} {t("jours", "days")}</p>
                <p>{t("Garantie", "Warranty")}: {quote.warrantyMonths} {t("mois", "months")}</p>
                <p>{t("Qualite", "Quality")}: {quote.qualityScore}/10</p>
              </button>
            ))}
          </div>
          <p className="pm-analysis">{t("Analyse: ", "Analysis: ")}{bestQuote.vendor}{t(" offre le meilleur compromis cout/delai/qualite pour cette demande.", " offers the strongest cost/speed/quality tradeoff for this request.")}</p>
          {approvedQuoteVendor ? <p className="feedback-ok">{t("Soumission approuvee: ", "Approved quote: ")}{approvedQuoteVendor}</p> : null}
          <div className="row">
            <Button onClick={handleApproveQuote}>
              {t("Approuver soumission", "Approve quotation")}: {selectedQuote.vendor}
            </Button>
            <Button variant="secondary" onClick={() => setQuoteBankOpen((current) => !current)}>
              {t("Ouvrir details soumission", "Open quotation details")}
            </Button>
          </div>
          <p className="pm-meta">
            {t("Soumission selectionnee", "Selected quotation")}: <strong>{selectedQuote.vendor}</strong>
          </p>
        </Card>
      </div>

      <Card className="stack">
        <div className="row spread">
          <h3>{t("Gestion des utilisateurs du service", "Service company user management")}</h3>
          <Input aria-label={t("Rechercher utilisateur", "Search user")} className="pm-search" placeholder={t("Rechercher un utilisateur...", "Search a user...")} value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
        </div>
        <div className="pm-managed-form">
          <Input
            value={newManagedUserName}
            onChange={(event) => setNewManagedUserName(event.target.value)}
            placeholder={t("Nom du membre", "Member name")}
          />
          <select className="input" value={newManagedUserRole} onChange={(event) => setNewManagedUserRole(event.target.value as ManagedUser["role"])}>
            <option value="manager">{t("Gestionnaire", "Manager")}</option>
            <option value="technician">{t("Technicien", "Technician")}</option>
            <option value="client">{t("Client", "Client")}</option>
          </select>
          <Button onClick={handleAddManagedUser}>{t("Ajouter membre", "Add member")}</Button>
        </div>
        <div className="pm-users-grid">
          {filteredUsers.map((user) => (
            <div key={user.id} className="pm-user-row">
              <div>
                <strong>{user.name}</strong>
                <p>{roleLabel(user.role, t)}</p>
              </div>
              <span>{statusLabel(user.status, t)}</span>
              <div className="row">
                <Button variant="secondary" onClick={() => handleToggleUserRole(user.id)}>{t("Modifier role", "Edit role")}</Button>
                <Button variant="ghost" onClick={() => handleToggleUserStatus(user.id)}>{user.status === "disabled" ? t("Reactiver", "Re-enable") : t("Desactiver", "Deactivate")}</Button>
                <Button
                  variant="ghost"
                  className="pm-icon-btn"
                  onClick={() => handleDeleteManagedUser(user.id)}
                  aria-label={t("Supprimer", "Delete")}
                  title={t("Supprimer", "Delete")}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                  </svg>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="stack">
        <h3>{t("Parametres de l'entreprise", "Company parameters")}</h3>
        <p className="muted">{t("Configurez les heures du bureau, les tarifs et le temps minimum necessaire avant de programmer un service.", "Configure office hours, rates, and lead time before scheduling service.")}</p>
        <div className="pm-bank-form-grid">
          <label className="field">
            <span>{t("Description heures bureau", "Office hours description")}</span>
            <Input value={officeHoursDescription} onChange={(event) => setOfficeHoursDescription(event.target.value)} />
          </label>
          <label className="field">
            <span>{t("Heure ouverture", "Open time")}</span>
            <Input type="time" value={officeOpenTime} onChange={(event) => setOfficeOpenTime(event.target.value)} />
          </label>
          <label className="field">
            <span>{t("Heure fermeture", "Close time")}</span>
            <Input type="time" value={officeCloseTime} onChange={(event) => setOfficeCloseTime(event.target.value)} />
          </label>
          <label className="field">
            <span>{t("Tarif technicien ($/h)", "Technician rate ($/h)")}</span>
            <Input value={technicianHourlyRate} onChange={(event) => setTechnicianHourlyRate(event.target.value)} />
          </label>
          <label className="field">
            <span>{t("Tarif heures supplementaires ($/h)", "Overtime rate ($/h)")}</span>
            <Input value={overtimeHourlyRate} onChange={(event) => setOvertimeHourlyRate(event.target.value)} />
          </label>
          <label className="field">
            <span>{t("Delai de programmation (jours)", "Lead time (days)")}</span>
            <Input type="number" min={0} value={leadTimeParam} onChange={(event) => setLeadTimeParam(event.target.value)} />
          </label>
        </div>
        <div className="row">
          <Button onClick={() => void handleSaveCompanyParameters()}>{t("Enregistrer", "Save")}</Button>
        </div>
      </Card>

      <div className="pm-grid-two">
        <Card className="stack">
          <header className="pm-bank-header">
            <h3>{t("Banque des usagers de l'entreprise de service", "Service company user bank")}</h3>
            <p>{t("Ajoutez les membres internes et rattachez-les par type de compagnie, travaux et section projet.", "Add internal members and map them by company type, work type, and project section.")}</p>
          </header>
          <div className="pm-bank-form-grid">
            <label className="field">
              <span>{t("Nom complet", "Full name")}</span>
              <Input value={bankUserName} onChange={(event) => setBankUserName(event.target.value)} placeholder={t("Ex: Alex Martin", "Ex: Alex Martin")} />
            </label>
            <label className="field">
              <span>{t("Courriel", "Email")}</span>
              <Input value={bankUserEmail} onChange={(event) => setBankUserEmail(event.target.value)} placeholder={t("nom@compagnie.com", "name@company.com")} />
            </label>
            <label className="field">
              <span>{t("Role", "Role")}</span>
              <select className="input" value={bankUserRole} onChange={(event) => setBankUserRole(event.target.value as ServiceCompanyUserRecord["role"])}>
                <option value="manager">{t("Gestionnaire", "Manager")}</option>
                <option value="technician">{t("Technicien", "Technician")}</option>
                <option value="coordinator">{t("Coordonnateur", "Coordinator")}</option>
              </select>
            </label>
            <label className="field">
              <span>{t("Type de compagnie", "Company type")}</span>
              <select className="input" value={bankUserCompanyType} onChange={(event) => setBankUserCompanyType(event.target.value as CompanyType)}>
                {companyTypeOptions.map((option) => <option key={option} value={option}>{companyTypeLabel(option, t)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t("Type de travaux", "Work type")}</span>
              <select className="input" value={bankUserWorkType} onChange={(event) => setBankUserWorkType(event.target.value as WorkType)}>
                {workTypeOptions.map((option) => <option key={option} value={option}>{workTypeLabel(option, t)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t("Section projet", "Project section")}</span>
              <select className="input" value={bankUserSection} onChange={(event) => setBankUserSection(event.target.value as ProjectSection)}>
                {sectionOptions.map((option) => <option key={option} value={option}>{sectionLabel(option, t)}</option>)}
              </select>
            </label>
          </div>
          <div className="row spread">
            <span className="muted">{t("Total usagers en banque", "Total users in bank")}: <strong>{bankUsers.length}</strong></span>
            <Button onClick={handleAddBankUser}>{t("Ajouter a la banque", "Add to bank")}</Button>
          </div>
        </Card>

        <Card className="stack">
          <header className="pm-bank-header">
            <h3>{t("Banque clients + soumissions recues", "Client list + received quotations bank")}</h3>
            <p>{t("Consolidez les soumissions recues pour filtrer ensuite par compagnie, travaux et section projet.", "Consolidate received quotations and filter by company, work type, and project section.")}</p>
          </header>
          <div className="pm-bank-form-grid">
            <label className="field">
              <span>{t("Client", "Client")}</span>
              <Input value={quoteClientName} onChange={(event) => setQuoteClientName(event.target.value)} placeholder={t("Nom de la compagnie", "Company name")} />
            </label>
            <label className="field">
              <span>{t("Courriel client", "Client email")}</span>
              <Input value={quoteClientEmail} onChange={(event) => setQuoteClientEmail(event.target.value)} placeholder={t("contact@client.com", "contact@client.com")} />
            </label>
            <label className="field">
              <span>{t("Reference soumission", "Quotation reference")}</span>
              <Input value={quoteRef} onChange={(event) => setQuoteRef(event.target.value)} placeholder="Q-XXX-000" />
            </label>
            <label className="field">
              <span>{t("Montant", "Amount")}</span>
              <Input value={quoteAmount} onChange={(event) => setQuoteAmount(event.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span>{t("Statut", "Status")}</span>
              <select className="input" value={quoteStatus} onChange={(event) => setQuoteStatus(event.target.value as ClientQuotationRecord["status"])}>
                <option value="received">{t("Recue", "Received")}</option>
                <option value="review">{t("En revue", "In review")}</option>
                <option value="approved">{t("Approuvee", "Approved")}</option>
                <option value="rejected">{t("Refusee", "Rejected")}</option>
              </select>
            </label>
            <label className="field">
              <span>{t("Type de compagnie", "Company type")}</span>
              <select className="input" value={quoteCompanyType} onChange={(event) => setQuoteCompanyType(event.target.value as CompanyType)}>
                {companyTypeOptions.map((option) => <option key={option} value={option}>{companyTypeLabel(option, t)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t("Type de travaux", "Work type")}</span>
              <select className="input" value={quoteWorkType} onChange={(event) => setQuoteWorkType(event.target.value as WorkType)}>
                {workTypeOptions.map((option) => <option key={option} value={option}>{workTypeLabel(option, t)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t("Section projet", "Project section")}</span>
              <select className="input" value={quoteSection} onChange={(event) => setQuoteSection(event.target.value as ProjectSection)}>
                {sectionOptions.map((option) => <option key={option} value={option}>{sectionLabel(option, t)}</option>)}
              </select>
            </label>
          </div>
          <div className="row spread">
            <span className="muted">{t("Total soumissions en banque", "Total quotations in bank")}: <strong>{bankQuotes.length}</strong></span>
            <Button onClick={handleAddClientQuote}>{t("Ajouter soumission", "Add quotation")}</Button>
          </div>
        </Card>
      </div>

      <Card className="stack">
        <div className="row spread">
          <h3>{t("Filtres par categorie", "Filters by category")}</h3>
        </div>
        <div className="pm-bank-filter-grid">
          <label className="field">
            <span>{t("Nom compagnie / client", "Company / client name")}</span>
            <Input value={filterCompanyName} onChange={(event) => setFilterCompanyName(event.target.value)} placeholder={t("Rechercher une compagnie", "Search a company")} />
          </label>
          <label className="field">
            <span>{t("Type de compagnie", "Company type")}</span>
            <select className="input" value={filterCompanyType} onChange={(event) => setFilterCompanyType(event.target.value as CompanyType | "all")}>
              <option value="all">{t("Tous types de compagnie", "All company types")}</option>
              {companyTypeOptions.map((option) => <option key={option} value={option}>{companyTypeLabel(option, t)}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{t("Type de travaux", "Work type")}</span>
            <select className="input" value={filterWorkType} onChange={(event) => setFilterWorkType(event.target.value as WorkType | "all")}>
              <option value="all">{t("Tous types de travaux", "All work types")}</option>
              {workTypeOptions.map((option) => <option key={option} value={option}>{workTypeLabel(option, t)}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{t("Section projet", "Project section")}</span>
            <select className="input" value={filterSection} onChange={(event) => setFilterSection(event.target.value as ProjectSection | "all")}>
              <option value="all">{t("Toutes sections projet", "All project sections")}</option>
              {sectionOptions.map((option) => <option key={option} value={option}>{sectionLabel(option, t)}</option>)}
            </select>
          </label>
        </div>
      </Card>

      <div className="pm-grid-two">
        <Card className="stack">
          <h3>{t("Registre usagers service", "Service user registry")}</h3>
          <div className="pm-bank-table">
            <div className="pm-bank-table-head">
              <span>{t("Nom", "Name")}</span><span>{t("Role", "Role")}</span><span>{t("Type compagnie", "Company type")}</span><span>{t("Type travaux", "Work type")}</span><span>{t("Section projet", "Project section")}</span>
            </div>
            {filteredBankUsers.map((entry) => (
              <div key={entry.id} className="pm-bank-table-row">
                <span>{entry.name}</span>
                <span>{bankRoleLabel(entry.role, t)}</span>
                <span>{companyTypeLabel(entry.companyType, t)}</span>
                <span>{workTypeLabel(entry.workType, t)}</span>
                <span>{sectionLabel(entry.projectSection, t)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="stack">
          <h3>{t("Registre clients et soumissions", "Client and quotation registry")}</h3>
          <div className="pm-bank-table">
            <div className="pm-bank-table-head">
              <span>{t("Client", "Client")}</span><span>{t("Ref", "Ref")}</span><span>{t("Montant", "Amount")}</span><span>{t("Type travaux", "Work type")}</span><span>{t("Section", "Section")}</span>
            </div>
            {filteredBankQuotes.map((entry) => (
              <div key={entry.id} className="pm-bank-table-row">
                  <span>{entry.clientName}<small className="pm-inline-meta">{quoteStatusLabel(entry.status, t)}</small></span>
                  <span>{entry.quoteRef}</span>
                  <span>${entry.amount.toFixed(0)}</span>
                  <span>{workTypeLabel(entry.workType, t)}</span>
                <span>{sectionLabel(entry.projectSection, t)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {quoteBankOpen ? (
        <div className="dialog-overlay pm-quote-modal-overlay" onClick={() => setQuoteBankOpen(false)} role="presentation">
          <div className="dialog-content pm-quote-modal-content stack" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <div className="row spread">
              <h3>{t("Details de soumission et banque", "Quotation details and bank")}</h3>
              <Button variant="ghost" onClick={() => setQuoteBankOpen(false)}>{t("Fermer", "Close")}</Button>
            </div>

            <Card className="stack">
              <div className="pm-quote-focus-head">
                <h4>{t("Soumission comparee selectionnee", "Selected compared quotation")}</h4>
                <strong className="pm-quote-vendor-pill">{modalFocusQuote.title}</strong>
              </div>
              <div className="pm-quote-metric-grid">
                <article className="pm-quote-metric">
                  <span>{t("Prix", "Price")}</span>
                  <strong>{modalFocusQuote.amount}</strong>
                </article>
                <article className="pm-quote-metric">
                  <span>{t(modalFocusQuote.metric2LabelFr, modalFocusQuote.metric2LabelEn)}</span>
                  <strong>{modalFocusQuote.metric2Value}</strong>
                </article>
                <article className="pm-quote-metric">
                  <span>{t(modalFocusQuote.metric3LabelFr, modalFocusQuote.metric3LabelEn)}</span>
                  <strong>{modalFocusQuote.metric3Value}</strong>
                </article>
                <article className="pm-quote-metric">
                  <span>{t(modalFocusQuote.metric4LabelFr, modalFocusQuote.metric4LabelEn)}</span>
                  <strong>{modalFocusQuote.metric4Value}</strong>
                </article>
              </div>
            </Card>

            <Card className="stack">
              <h4>{t("Banque des soumissions", "Quotation bank")}</h4>
              <div className="pm-bank-filter-grid">
                <Input
                  value={filterCompanyName}
                  onChange={(event) => setFilterCompanyName(event.target.value)}
                  placeholder={t("Filtrer par nom compagnie/client", "Filter by company/client name")}
                />
                <select className="input" value={filterCompanyType} onChange={(event) => setFilterCompanyType(event.target.value as CompanyType | "all")}>
                  <option value="all">{t("Tous types de compagnie", "All company types")}</option>
                  {companyTypeOptions.map((option) => <option key={option} value={option}>{companyTypeLabel(option, t)}</option>)}
                </select>
                <select className="input" value={filterWorkType} onChange={(event) => setFilterWorkType(event.target.value as WorkType | "all")}>
                  <option value="all">{t("Tous types de travaux", "All work types")}</option>
                  {workTypeOptions.map((option) => <option key={option} value={option}>{workTypeLabel(option, t)}</option>)}
                </select>
                <select className="input" value={filterSection} onChange={(event) => setFilterSection(event.target.value as ProjectSection | "all")}>
                  <option value="all">{t("Toutes sections projet", "All project sections")}</option>
                  {sectionOptions.map((option) => <option key={option} value={option}>{sectionLabel(option, t)}</option>)}
                </select>
              </div>
              <div className="pm-bank-table">
                <div className="pm-bank-table-head">
                  <span>{t("Compagnie", "Company")}</span><span>{t("Ref", "Ref")}</span><span>{t("Montant", "Amount")}</span><span>{t("Travaux", "Work")}</span><span>{t("Projet", "Project")}</span>
                </div>
                {filteredBankQuotes.map((entry) => (
                  <button key={entry.id} className={`pm-bank-table-row ${selectedBankQuote?.id === entry.id ? "is-selected" : ""}`} onClick={() => setSelectedBankQuoteId(entry.id)} type="button">
                    <span>{entry.clientName}</span>
                    <span>{entry.quoteRef}</span>
                    <span>${entry.amount.toFixed(0)}</span>
                    <span>{workTypeLabel(entry.workType, t)}</span>
                    <span>{sectionLabel(entry.projectSection, t)}</span>
                  </button>
                ))}
              </div>
              {selectedBankQuote ? (
                <div className="pm-bank-detail">
                  <p><strong>{selectedBankQuote.clientName}</strong> ({selectedBankQuote.clientEmail})</p>
                  <p>{t("Type compagnie", "Company type")}: {companyTypeLabel(selectedBankQuote.companyType, t)}</p>
                  <p>{t("Type travaux", "Work type")}: {workTypeLabel(selectedBankQuote.workType, t)}</p>
                  <p>{t("Section projet", "Project section")}: {sectionLabel(selectedBankQuote.projectSection, t)}</p>
                </div>
              ) : null}
            </Card>
          </div>
        </div>
      ) : null}
    </section>
  );
}
