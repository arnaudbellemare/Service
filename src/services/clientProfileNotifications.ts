export type ClientNotificationType = "request" | "order" | "quote" | "project" | "system";

export interface ClientProfileNotification {
  id: string;
  createdAt: string;
  readAt: string | null;
  type: ClientNotificationType;
  titleFr: string;
  titleEn: string;
  messageFr: string;
  messageEn: string;
}

interface CreateClientNotificationInput {
  type: ClientNotificationType;
  titleFr: string;
  titleEn: string;
  messageFr: string;
  messageEn: string;
}

const STORAGE_KEY = "portal-client-notifications";
export const CLIENT_NOTIFICATIONS_EVENT = "portal-client-notifications-change";

function canUseStorage(): boolean {
  return typeof window !== "undefined";
}

function readRaw(): ClientProfileNotification[] {
  if (!canUseStorage()) {
    return [];
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    return [];
  }

  try {
    const parsed = JSON.parse(stored) as ClientProfileNotification[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRaw(notifications: ClientProfileNotification[]): void {
  if (!canUseStorage()) {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
  window.dispatchEvent(new CustomEvent(CLIENT_NOTIFICATIONS_EVENT));
}

function sortByRecent(notifications: ClientProfileNotification[]): ClientProfileNotification[] {
  return [...notifications].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function listClientNotifications(): ClientProfileNotification[] {
  return sortByRecent(readRaw());
}

export function createClientNotification(
  input: CreateClientNotificationInput
): ClientProfileNotification {
  const generatedId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `cn-${Date.now()}`;
  const notification: ClientProfileNotification = {
    id: generatedId,
    createdAt: new Date().toISOString(),
    readAt: null,
    type: input.type,
    titleFr: input.titleFr,
    titleEn: input.titleEn,
    messageFr: input.messageFr,
    messageEn: input.messageEn
  };

  const current = readRaw();
  writeRaw([notification, ...current]);
  return notification;
}

export function markAllClientNotificationsRead(): void {
  const now = new Date().toISOString();
  const current = readRaw();
  const updated = current.map((notification) =>
    notification.readAt ? notification : { ...notification, readAt: now }
  );
  writeRaw(updated);
}

export function markClientNotificationRead(notificationId: string): void {
  const current = readRaw();
  const now = new Date().toISOString();
  const updated = current.map((notification) =>
    notification.id === notificationId && !notification.readAt
      ? { ...notification, readAt: now }
      : notification
  );
  writeRaw(updated);
}

export function clearClientNotifications(): void {
  writeRaw([]);
}

export function getUnreadClientNotificationsCount(): number {
  return readRaw().filter((notification) => !notification.readAt).length;
}
