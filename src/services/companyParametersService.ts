import {isSupabaseConfigured, supabase} from "../lib/supabaseClient";

export interface CompanyParametersRecord {
  id: string;
  createdAt: string;
  officeHoursDescription: string;
  officeOpenTime: string;
  officeCloseTime: string;
  technicianHourlyRate: number;
  overtimeHourlyRate: number;
  leadTimeDays: number;
  serviceEmail: string;
}

const STORAGE_KEY = "pm-company-parameters";

const seeded: CompanyParametersRecord = {
  id: "cp-1",
  createdAt: "2026-02-20T10:00:00.000Z",
  officeHoursDescription: "Mon–Fri 07:00 – 18:00",
  officeOpenTime: "07:00",
  officeCloseTime: "18:00",
  technicianHourlyRate: 145,
  overtimeHourlyRate: 195,
  leadTimeDays: 1,
  serviceEmail: "ops@velora.com"
};

function canUseStorage(): boolean {
  return typeof window !== "undefined";
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function saveLocal(params: CompanyParametersRecord): void {
  if (!canUseStorage()) {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(params));
}

function loadLocal(): CompanyParametersRecord {
  if (!canUseStorage()) {
    return seeded;
  }
  const stored = parseJson<CompanyParametersRecord>(window.localStorage.getItem(STORAGE_KEY));
  if (!stored) {
    saveLocal(seeded);
    return seeded;
  }
  return stored;
}

export async function getCompanyParameters(): Promise<CompanyParametersRecord> {
  if (!isSupabaseConfigured) {
    return loadLocal();
  }

  try {
    const {data, error} = await (supabase as any)
      .from("pm_company_parameters")
      .select("*")
      .order("created_at", {ascending: false})
      .limit(1)
      .maybeSingle();
    if (error) {
      throw error;
    }
    const row = data as CompanyParametersRecord | null;
    if (!row) {
      return loadLocal();
    }
    return row;
  } catch (error) {
    console.warn("[companyParametersService] fallback get", error);
    return loadLocal();
  }
}

export async function upsertCompanyParameters(
  patch: Partial<Omit<CompanyParametersRecord, "id" | "createdAt">>
): Promise<CompanyParametersRecord> {
  const base = loadLocal();
  const next: CompanyParametersRecord = {
    ...base,
    ...patch,
    id: base.id || seeded.id,
    createdAt: new Date().toISOString()
  };

  if (!isSupabaseConfigured) {
    saveLocal(next);
    return next;
  }

  try {
    const payload = {
      office_hours_description: next.officeHoursDescription,
      office_open_time: next.officeOpenTime,
      office_close_time: next.officeCloseTime,
      technician_hourly_rate: next.technicianHourlyRate,
      overtime_hourly_rate: next.overtimeHourlyRate,
      lead_time_days: next.leadTimeDays,
      service_email: next.serviceEmail
    };
    const {data, error} = await (supabase as any)
      .from("pm_company_parameters")
      .upsert(payload, {onConflict: "id"})
      .select("*")
      .single();
    if (error) {
      throw error;
    }
    const row = data as CompanyParametersRecord;
    saveLocal(row);
    return row;
  } catch (error) {
    console.warn("[companyParametersService] fallback upsert", error);
    saveLocal(next);
    return next;
  }
}
