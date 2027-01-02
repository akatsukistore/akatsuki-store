export type OrderStatus = "received" | "in_progress" | "completed" | "rejected";

export interface SubmittedOrder {
  orderCode: string;
  status: OrderStatus;
  etaMinutes: number;
  preview: boolean;
}

export interface OrderPayload {
  productId: string;
  offerId: string;
  accountIdentifier: string;
  customerEmail?: string | undefined;
  server?: string | undefined;
  customerPhone: string;
  paymentMethod: string;
  receiptFileName?: string | undefined;
  receiptDataUrl?: string | undefined;
}

const ENDPOINT = "/.netlify/functions/orders";
export const ORDER_ETA_MINUTES = 5;

function previewCode(): string {
  return "AKS-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

/** Submit order in-app. If backend not configured yet, returns a clearly
 *  labelled preview order kept on this device only. */
export async function submitOrder(payload: OrderPayload): Promise<SubmittedOrder> {
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as {
      order?: { orderCode: string; status: OrderStatus; etaMinutes: number };
      preview?: boolean;
    } | null;
    if (res.ok && data?.order) {
      return { ...data.order, preview: false };
    }
    if (res.status === 503) {
      return { orderCode: previewCode(), status: "received", etaMinutes: ORDER_ETA_MINUTES, preview: true };
    }
    throw new Error("order_failed");
  } catch (error) {
    if (error instanceof Error && error.message === "order_failed") throw error;
    // Offline / local preview: keep order on device, labelled preview.
    return { orderCode: previewCode(), status: "received", etaMinutes: ORDER_ETA_MINUTES, preview: true };
  }
}

export async function fetchOrderStatus(code: string): Promise<SubmittedOrder | null> {
  try {
    const res = await fetch(`${ENDPOINT}?code=${encodeURIComponent(code)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { order: { orderCode: string; status: OrderStatus; etaMinutes: number } };
    return { ...data.order, preview: false };
  } catch {
    return null;
  }
}

export interface AdminOrder {
  order_code: string;
  status: OrderStatus;
  product_name: string;
  offer_label: string;
  amount_label: string;
  account_identifier: string;
  customer_email: string | null;
  server: string | null;
  customer_phone: string;
  payment_method: string;
  receipt_file_name: string | null;
  created_at: string;
}

export async function fetchAdminOrders(token: string): Promise<AdminOrder[] | null> {
  try {
    const res = await fetch(`${ENDPOINT}?admin=1`, { headers: { "x-admin-token": token } });
    if (!res.ok) return null;
    const data = (await res.json()) as { orders: AdminOrder[] };
    return data.orders;
  } catch {
    return null;
  }
}

export async function setAdminOrderStatus(
  token: string,
  orderCode: string,
  status: OrderStatus,
): Promise<boolean> {
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-token": token },
      body: JSON.stringify({ action: "set_status", orderCode, status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
