export type OrderTrackingStatus =
  | "en_attente"
  | "en_preparation"
  | "expediee"
  | "livree";

export type OrderDeliveryMode = "bureau" | "client";

export interface OrderTrackingAddress {
  street: string;
  city: string;
  postalCode: string;
}

export interface OrderTrackingItem {
  id: string;
  description: string;
  quantity: number;
}

export interface OrderTrackingRecord {
  id: string;
  displayNumber: string;
  status: OrderTrackingStatus;
  createdAt: string;
  clientName: string;
  clientEmail: string;
  address: OrderTrackingAddress;
  deliveryMode: OrderDeliveryMode;
  items: OrderTrackingItem[];
  subtotal: number;
  taxes: number;
  total: number;
}

const TRACKED_ORDERS: OrderTrackingRecord[] = [
  {
    id: "o-1447-17",
    displayNumber: "O#1447-17",
    status: "livree",
    createdAt: "2026-01-28T09:30:00.000Z",
    clientName: "SDC Enticy",
    clientEmail: "client@enticy.com",
    address: {
      street: "1160 Mackay",
      city: "Montréal",
      postalCode: "H3G 0G8"
    },
    deliveryMode: "client",
    items: [
      {
        id: "item-1",
        description: "Puce Mircom Fobs – SDC Enticy (x50)",
        quantity: 50
      }
    ],
    subtotal: 880,
    taxes: 131.78,
    total: 1011.78
  },
  {
    id: "o-1452-03",
    displayNumber: "O#1452-03",
    status: "expediee",
    createdAt: "2026-02-03T14:20:00.000Z",
    clientName: "SDC Mackay 1200",
    clientEmail: "contact@mackay1200.com",
    address: {
      street: "1200 Mackay",
      city: "Montréal",
      postalCode: "H3G 2H5"
    },
    deliveryMode: "bureau",
    items: [
      {
        id: "item-2",
        description: "Télécommandes garage Liftmaster (x12)",
        quantity: 12
      }
    ],
    subtotal: 456,
    taxes: 68.29,
    total: 524.29
  },
  {
    id: "o-1454-11",
    displayNumber: "O#1454-11",
    status: "en_preparation",
    createdAt: "2026-02-08T11:10:00.000Z",
    clientName: "SDC Sainte-Catherine",
    clientEmail: "info@saintecatherine.com",
    address: {
      street: "980 Rue Sainte-Catherine O",
      city: "Montréal",
      postalCode: "H3B 1E8"
    },
    deliveryMode: "client",
    items: [
      {
        id: "item-3",
        description: "Cartes d’accès MIFARE DESFire (x100)",
        quantity: 100
      }
    ],
    subtotal: 1500,
    taxes: 224.63,
    total: 1724.63
  }
];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function listTrackedOrders(): Promise<OrderTrackingRecord[]> {
  await wait(120);
  return TRACKED_ORDERS;
}

export async function getTrackedOrderById(
  orderId: string
): Promise<OrderTrackingRecord | null> {
  await wait(90);
  return TRACKED_ORDERS.find((order) => order.id === orderId) ?? null;
}

