import {listOwnerAvailabilitySlots, type OwnerAvailabilitySlot} from "./shopCatalogService";
import {listTickets} from "./ticketsService";

const DEFAULT_TECHNICIAN_CAPACITY_PER_DAY = 3;
const AUTO_WINDOW_DAYS = 14;

function makeAutoSlotId(date: string, part: "am" | "pm"): string {
  return `auto-${date}-${part}`;
}

function toDateOnly(value: string): string {
  return value.slice(0, 10);
}

function addDays(date: string, days: number): string {
  const cursor = new Date(`${date}T00:00:00`);
  cursor.setDate(cursor.getDate() + days);
  return cursor.toISOString().slice(0, 10);
}

export async function listBookableAvailabilitySlots(
  minDate: string,
  technicianCapacityPerDay = DEFAULT_TECHNICIAN_CAPACITY_PER_DAY
): Promise<OwnerAvailabilitySlot[]> {
  const published = await listOwnerAvailabilitySlots();
  const publishedFuture = published
    .filter((slot) => slot.isAvailable && toDateOnly(slot.date) >= minDate)
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));

  if (publishedFuture.length > 0) {
    return publishedFuture;
  }

  const tickets = await listTickets();
  const assignmentsByDate = new Map<string, number>();
  for (const ticket of tickets) {
    if (!ticket.assigned_to || !ticket.due_date || ticket.status === "resolved") {
      continue;
    }
    const date = toDateOnly(ticket.due_date);
    assignmentsByDate.set(date, (assignmentsByDate.get(date) ?? 0) + 1);
  }

  const cap = Math.max(1, technicianCapacityPerDay);
  const autoSlots: OwnerAvailabilitySlot[] = [];
  for (let i = 0; i < AUTO_WINDOW_DAYS; i += 1) {
    const date = addDays(minDate, i);
    const assigned = assignmentsByDate.get(date) ?? 0;
    if (assigned >= cap) {
      continue;
    }

    autoSlots.push({
      id: makeAutoSlotId(date, "am"),
      date,
      startTime: "09:00",
      endTime: "12:00",
      note: "Auto-capacity",
      isAvailable: true,
      updatedAt: new Date().toISOString()
    });
    autoSlots.push({
      id: makeAutoSlotId(date, "pm"),
      date,
      startTime: "13:00",
      endTime: "16:00",
      note: "Auto-capacity",
      isAvailable: true,
      updatedAt: new Date().toISOString()
    });
  }

  return autoSlots;
}
