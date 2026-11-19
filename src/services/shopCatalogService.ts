import {isSupabaseConfigured, supabase} from "../lib/supabaseClient";

export type ShopCategory = "access_control" | "intercom" | "hardware" | "surveillance";

export interface ShopProduct {
  id: string;
  nameFr: string;
  nameEn: string;
  category: ShopCategory;
  price: number;
  image: string;
  fallbackImage: string;
  updatedAt: string;
}

export interface OwnerAvailabilitySlot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  note: string;
  isAvailable: boolean;
  updatedAt: string;
}

interface ShopProductRow {
  id: string;
  name_fr: string;
  name_en: string;
  category: ShopCategory;
  price: number;
  image: string;
  fallback_image: string;
  updated_at: string;
}

interface OwnerAvailabilityRow {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  note: string;
  is_available: boolean;
  updated_at: string;
}

const PRODUCTS_TABLE = "shop_products";
const AVAILABILITY_TABLE = "shop_availability_slots";
const PRODUCTS_STORAGE_KEY = "shop-products-catalog";
const AVAILABILITY_STORAGE_KEY = "shop-owner-availability";

const seededProducts: ShopProduct[] = [
  {
    id: "fob-standard",
    nameFr: "Porte-cle RFID standard",
    nameEn: "Standard RFID key fob",
    category: "access_control",
    price: 17,
    image:
      "https://images.unsplash.com/photo-1586769852044-692d6e3703f0?auto=format&fit=crop&w=900&q=80",
    fallbackImage: "/images/products/fob-standard.svg",
    updatedAt: "2026-02-01T12:00:00.000Z"
  },
  {
    id: "fob-premium",
    nameFr: "Porte-cle RFID premium",
    nameEn: "Premium RFID key fob",
    category: "access_control",
    price: 26,
    image:
      "https://images.unsplash.com/photo-1514996937319-344454492b37?auto=format&fit=crop&w=900&q=80",
    fallbackImage: "/images/products/fob-premium.svg",
    updatedAt: "2026-02-01T12:00:00.000Z"
  },
  {
    id: "interphone-module",
    nameFr: "Module interphone residentiel",
    nameEn: "Residential intercom module",
    category: "intercom",
    price: 245,
    image:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80",
    fallbackImage: "/images/products/intercom-module.svg",
    updatedAt: "2026-02-01T12:00:00.000Z"
  },
  {
    id: "gache-electrique",
    nameFr: "Gache electrique renforcee",
    nameEn: "Reinforced electric strike",
    category: "hardware",
    price: 89,
    image:
      "https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=900&q=80",
    fallbackImage: "/images/products/electric-strike.svg",
    updatedAt: "2026-02-01T12:00:00.000Z"
  },
  {
    id: "camera-ip",
    nameFr: "Camera IP interieure HD",
    nameEn: "Indoor HD IP camera",
    category: "surveillance",
    price: 132,
    image:
      "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=900&q=80",
    fallbackImage: "/images/products/ip-camera.svg",
    updatedAt: "2026-02-01T12:00:00.000Z"
  }
];

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}`;
}

function parseJson<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function listProductsFromStorage(): ShopProduct[] {
  if (typeof window === "undefined") {
    return seededProducts;
  }
  const raw = window.localStorage.getItem(PRODUCTS_STORAGE_KEY);
  const parsed = parseJson<ShopProduct>(raw);
  if (parsed.length === 0) {
    window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(seededProducts));
    return seededProducts;
  }
  return parsed;
}

function saveProductsToStorage(products: ShopProduct[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
}

function listAvailabilityFromStorage(): OwnerAvailabilitySlot[] {
  if (typeof window === "undefined") {
    return [];
  }
  const raw = window.localStorage.getItem(AVAILABILITY_STORAGE_KEY);
  return parseJson<OwnerAvailabilitySlot>(raw);
}

function saveAvailabilityToStorage(slots: OwnerAvailabilitySlot[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(AVAILABILITY_STORAGE_KEY, JSON.stringify(slots));
}

function toProductRecord(row: ShopProductRow): ShopProduct {
  return {
    id: row.id,
    nameFr: row.name_fr,
    nameEn: row.name_en,
    category: row.category,
    price: row.price,
    image: row.image,
    fallbackImage: row.fallback_image,
    updatedAt: row.updated_at
  };
}

function toAvailabilityRecord(row: OwnerAvailabilityRow): OwnerAvailabilitySlot {
  return {
    id: row.id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    note: row.note,
    isAvailable: row.is_available,
    updatedAt: row.updated_at
  };
}

export async function listShopProducts(): Promise<ShopProduct[]> {
  if (!isSupabaseConfigured) {
    return listProductsFromStorage();
  }
  try {
    const {data, error} = await (supabase as any)
      .from(PRODUCTS_TABLE)
      .select("*")
      .order("updated_at", {ascending: false});
    if (error || !data) throw error;
    return (data as ShopProductRow[]).map(toProductRecord);
  } catch (error) {
    console.warn("[shopCatalogService] fallback listShopProducts", error);
    return listProductsFromStorage();
  }
}

export async function createShopProduct(
  input: Omit<ShopProduct, "id" | "updatedAt">
): Promise<ShopProduct> {
  if (!isSupabaseConfigured) {
    const created: ShopProduct = {
      id: makeId("product"),
      updatedAt: new Date().toISOString(),
      ...input
    };
    const next = [created, ...listProductsFromStorage()];
    saveProductsToStorage(next);
    return created;
  }

  try {
    const payload = {
      id: makeId("product"),
      name_fr: input.nameFr,
      name_en: input.nameEn,
      category: input.category,
      price: input.price,
      image: input.image,
      fallback_image: input.fallbackImage
    };
    const {data, error} = await (supabase as any)
      .from(PRODUCTS_TABLE)
      .insert(payload)
      .select("*")
      .single();
    if (error || !data) throw error;
    return toProductRecord(data as ShopProductRow);
  } catch (error) {
    console.warn("[shopCatalogService] fallback createShopProduct", error);
    const created: ShopProduct = {
      id: makeId("product"),
      updatedAt: new Date().toISOString(),
      ...input
    };
    const next = [created, ...listProductsFromStorage()];
    saveProductsToStorage(next);
    return created;
  }
}

export async function updateShopProduct(
  productId: string,
  patch: Partial<Omit<ShopProduct, "id" | "updatedAt">>
): Promise<ShopProduct> {
  if (!isSupabaseConfigured) {
    const current = listProductsFromStorage();
    const idx = current.findIndex((p) => p.id === productId);
    if (idx < 0) throw new Error("Product not found");
    const updated: ShopProduct = {
      ...current[idx],
      ...patch,
      updatedAt: new Date().toISOString()
    };
    current[idx] = updated;
    saveProductsToStorage(current);
    return updated;
  }

  try {
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString()
    };
    if (patch.nameFr !== undefined) payload.name_fr = patch.nameFr;
    if (patch.nameEn !== undefined) payload.name_en = patch.nameEn;
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.price !== undefined) payload.price = patch.price;
    if (patch.image !== undefined) payload.image = patch.image;
    if (patch.fallbackImage !== undefined) payload.fallback_image = patch.fallbackImage;

    const {data, error} = await (supabase as any)
      .from(PRODUCTS_TABLE)
      .update(payload)
      .eq("id", productId)
      .select("*")
      .single();
    if (error || !data) throw error;
    return toProductRecord(data as ShopProductRow);
  } catch (error) {
    console.warn("[shopCatalogService] fallback updateShopProduct", error);
    const current = listProductsFromStorage();
    const idx = current.findIndex((p) => p.id === productId);
    if (idx < 0) throw new Error("Product not found");
    const updated: ShopProduct = {
      ...current[idx],
      ...patch,
      updatedAt: new Date().toISOString()
    };
    current[idx] = updated;
    saveProductsToStorage(current);
    return updated;
  }
}

export async function deleteShopProduct(productId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    saveProductsToStorage(listProductsFromStorage().filter((p) => p.id !== productId));
    return;
  }

  try {
    const {error} = await (supabase as any)
      .from(PRODUCTS_TABLE)
      .delete()
      .eq("id", productId);
    if (error) throw error;
  } catch (error) {
    console.warn("[shopCatalogService] fallback deleteShopProduct", error);
    saveProductsToStorage(listProductsFromStorage().filter((p) => p.id !== productId));
  }
}

export async function listOwnerAvailabilitySlots(): Promise<OwnerAvailabilitySlot[]> {
  if (!isSupabaseConfigured) {
    return listAvailabilityFromStorage();
  }

  try {
    const {data, error} = await (supabase as any)
      .from(AVAILABILITY_TABLE)
      .select("*")
      .eq("is_available", true)
      .order("date", {ascending: true});
    if (error || !data) throw error;
    return (data as OwnerAvailabilityRow[]).map(toAvailabilityRecord);
  } catch (error) {
    console.warn("[shopCatalogService] fallback listOwnerAvailabilitySlots", error);
    return listAvailabilityFromStorage();
  }
}

export async function createOwnerAvailabilitySlot(
  input: Omit<OwnerAvailabilitySlot, "id" | "updatedAt" | "isAvailable">
): Promise<OwnerAvailabilitySlot> {
  if (!isSupabaseConfigured) {
    const created: OwnerAvailabilitySlot = {
      id: makeId("slot"),
      updatedAt: new Date().toISOString(),
      isAvailable: true,
      ...input
    };
    const next = [created, ...listAvailabilityFromStorage()];
    saveAvailabilityToStorage(next);
    return created;
  }

  try {
    const payload = {
      id: makeId("slot"),
      date: input.date,
      start_time: input.startTime,
      end_time: input.endTime,
      note: input.note,
      is_available: true
    };
    const {data, error} = await (supabase as any)
      .from(AVAILABILITY_TABLE)
      .insert(payload)
      .select("*")
      .single();
    if (error || !data) throw error;
    return toAvailabilityRecord(data as OwnerAvailabilityRow);
  } catch (error) {
    console.warn("[shopCatalogService] fallback createOwnerAvailabilitySlot", error);
    const created: OwnerAvailabilitySlot = {
      id: makeId("slot"),
      updatedAt: new Date().toISOString(),
      isAvailable: true,
      ...input
    };
    const next = [created, ...listAvailabilityFromStorage()];
    saveAvailabilityToStorage(next);
    return created;
  }
}

export async function deleteOwnerAvailabilitySlot(slotId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    saveAvailabilityToStorage(listAvailabilityFromStorage().filter((slot) => slot.id !== slotId));
    return;
  }

  try {
    const {error} = await (supabase as any)
      .from(AVAILABILITY_TABLE)
      .delete()
      .eq("id", slotId);
    if (error) throw error;
  } catch (error) {
    console.warn("[shopCatalogService] fallback deleteOwnerAvailabilitySlot", error);
    saveAvailabilityToStorage(listAvailabilityFromStorage().filter((slot) => slot.id !== slotId));
  }
}
