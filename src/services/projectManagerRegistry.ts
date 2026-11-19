import {isSupabaseConfigured, supabase} from "../lib/supabaseClient";

export type CompanyType = "condo" | "commercial" | "industrial" | "institutional";
export type WorkType = "electrical" | "plumbing" | "hvac" | "renovation" | "maintenance";
export type ProjectSection = "lobby" | "parking" | "roof" | "unit" | "common_areas";

export interface ServiceCompanyUserRecord {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  role: "manager" | "technician" | "coordinator";
  companyType: CompanyType;
  workType: WorkType;
  projectSection: ProjectSection;
}

export interface ClientQuotationRecord {
  id: string;
  createdAt: string;
  clientName: string;
  clientEmail: string;
  quoteRef: string;
  amount: number;
  status: "received" | "review" | "approved" | "rejected";
  companyType: CompanyType;
  workType: WorkType;
  projectSection: ProjectSection;
}

interface ServiceUserRow {
  id: string;
  created_at: string;
  name: string;
  email: string;
  role: "manager" | "technician" | "coordinator";
  company_type: CompanyType;
  work_type: WorkType;
  project_section: ProjectSection;
}

interface ClientQuoteRow {
  id: string;
  created_at: string;
  client_name: string;
  client_email: string;
  quote_ref: string;
  amount: number;
  status: "received" | "review" | "approved" | "rejected";
  company_type: CompanyType;
  work_type: WorkType;
  project_section: ProjectSection;
}

const USERS_KEY = "pm-bank-service-users";
const QUOTES_KEY = "pm-bank-client-quotes";
const USERS_TABLE = "pm_service_user_bank";
const QUOTES_TABLE = "pm_client_quotation_bank";

function canUseStorage(): boolean {
  return typeof window !== "undefined";
}

function parseJson<T>(raw: string | null): T[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}`;
}

function toServiceUserRecord(row: ServiceUserRow): ServiceCompanyUserRecord {
  return {
    id: row.id,
    createdAt: row.created_at,
    name: row.name,
    email: row.email,
    role: row.role,
    companyType: row.company_type,
    workType: row.work_type,
    projectSection: row.project_section
  };
}

function toClientQuoteRecord(row: ClientQuoteRow): ClientQuotationRecord {
  return {
    id: row.id,
    createdAt: row.created_at,
    clientName: row.client_name,
    clientEmail: row.client_email,
    quoteRef: row.quote_ref,
    amount: row.amount,
    status: row.status,
    companyType: row.company_type,
    workType: row.work_type,
    projectSection: row.project_section
  };
}

const seededUsers: ServiceCompanyUserRecord[] = [
  {
    id: "su-1",
    createdAt: "2026-02-20T09:10:00.000Z",
    name: "Mia Chen",
    email: "mia.chen@velora.com",
    role: "technician",
    companyType: "condo",
    workType: "hvac",
    projectSection: "roof"
  },
  {
    id: "su-2",
    createdAt: "2026-02-21T08:20:00.000Z",
    name: "Alex Martin",
    email: "alex.martin@velora.com",
    role: "coordinator",
    companyType: "commercial",
    workType: "electrical",
    projectSection: "common_areas"
  }
];

const seededQuotes: ClientQuotationRecord[] = [
  {
    id: "cq-1",
    createdAt: "2026-02-22T10:40:00.000Z",
    clientName: "SDC Enticy",
    clientEmail: "operations@enticy.ca",
    quoteRef: "Q-ENT-2401",
    amount: 1840,
    status: "review",
    companyType: "condo",
    workType: "plumbing",
    projectSection: "parking"
  },
  {
    id: "cq-2",
    createdAt: "2026-02-23T11:20:00.000Z",
    clientName: "Gestion Mackay",
    clientEmail: "service@mackay.ca",
    quoteRef: "Q-MKY-991",
    amount: 1965,
    status: "received",
    companyType: "commercial",
    workType: "electrical",
    projectSection: "lobby"
  }
];

function listServiceUsersFromStorage(): ServiceCompanyUserRecord[] {
  if (!canUseStorage()) {
    return seededUsers;
  }
  const entries = parseJson<ServiceCompanyUserRecord>(window.localStorage.getItem(USERS_KEY));
  if (entries.length === 0) {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(seededUsers));
    return seededUsers;
  }
  return entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function addServiceUserToStorage(
  input: Omit<ServiceCompanyUserRecord, "id" | "createdAt">
): ServiceCompanyUserRecord {
  const created: ServiceCompanyUserRecord = {
    id: makeId("su"),
    createdAt: new Date().toISOString(),
    ...input
  };
  const current = listServiceUsersFromStorage();
  const updated = [created, ...current];
  if (canUseStorage()) {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(updated));
  }
  return created;
}

function listClientQuotesFromStorage(): ClientQuotationRecord[] {
  if (!canUseStorage()) {
    return seededQuotes;
  }
  const entries = parseJson<ClientQuotationRecord>(window.localStorage.getItem(QUOTES_KEY));
  if (entries.length === 0) {
    window.localStorage.setItem(QUOTES_KEY, JSON.stringify(seededQuotes));
    return seededQuotes;
  }
  return entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function addClientQuoteToStorage(
  input: Omit<ClientQuotationRecord, "id" | "createdAt">
): ClientQuotationRecord {
  const created: ClientQuotationRecord = {
    id: makeId("cq"),
    createdAt: new Date().toISOString(),
    ...input
  };
  const current = listClientQuotesFromStorage();
  const updated = [created, ...current];
  if (canUseStorage()) {
    window.localStorage.setItem(QUOTES_KEY, JSON.stringify(updated));
  }
  return created;
}

export async function listServiceCompanyUsersBank(): Promise<ServiceCompanyUserRecord[]> {
  if (!isSupabaseConfigured) {
    return listServiceUsersFromStorage();
  }

  try {
    const {data, error} = await (supabase as any)
      .from(USERS_TABLE)
      .select("*")
      .order("created_at", {ascending: false});

    if (error || !data) {
      throw error;
    }

    return (data as ServiceUserRow[]).map(toServiceUserRecord);
  } catch (error) {
    console.warn("[projectManagerRegistry] fallback service-user bank", error);
    return listServiceUsersFromStorage();
  }
}

export async function addServiceCompanyUserToBank(
  input: Omit<ServiceCompanyUserRecord, "id" | "createdAt">
): Promise<ServiceCompanyUserRecord> {
  if (!isSupabaseConfigured) {
    return addServiceUserToStorage(input);
  }

  try {
    const payload = {
      id: makeId("su"),
      name: input.name,
      email: input.email,
      role: input.role,
      company_type: input.companyType,
      work_type: input.workType,
      project_section: input.projectSection
    };

    const {data, error} = await (supabase as any)
      .from(USERS_TABLE)
      .insert(payload)
      .select("*")
      .single();

    if (error || !data) {
      throw error;
    }

    return toServiceUserRecord(data as ServiceUserRow);
  } catch (error) {
    console.warn("[projectManagerRegistry] fallback add service-user", error);
    return addServiceUserToStorage(input);
  }
}

export async function listClientQuotationBank(): Promise<ClientQuotationRecord[]> {
  if (!isSupabaseConfigured) {
    return listClientQuotesFromStorage();
  }

  try {
    const {data, error} = await (supabase as any)
      .from(QUOTES_TABLE)
      .select("*")
      .order("created_at", {ascending: false});

    if (error || !data) {
      throw error;
    }

    return (data as ClientQuoteRow[]).map(toClientQuoteRecord);
  } catch (error) {
    console.warn("[projectManagerRegistry] fallback quote bank", error);
    return listClientQuotesFromStorage();
  }
}

export async function addClientQuotationToBank(
  input: Omit<ClientQuotationRecord, "id" | "createdAt">
): Promise<ClientQuotationRecord> {
  if (!isSupabaseConfigured) {
    return addClientQuoteToStorage(input);
  }

  try {
    const payload = {
      id: makeId("cq"),
      client_name: input.clientName,
      client_email: input.clientEmail,
      quote_ref: input.quoteRef,
      amount: input.amount,
      status: input.status,
      company_type: input.companyType,
      work_type: input.workType,
      project_section: input.projectSection
    };

    const {data, error} = await (supabase as any)
      .from(QUOTES_TABLE)
      .insert(payload)
      .select("*")
      .single();

    if (error || !data) {
      throw error;
    }

    return toClientQuoteRecord(data as ClientQuoteRow);
  } catch (error) {
    console.warn("[projectManagerRegistry] fallback add quote", error);
    return addClientQuoteToStorage(input);
  }
}
