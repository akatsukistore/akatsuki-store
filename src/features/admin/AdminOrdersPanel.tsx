import { useCallback, useEffect, useState, type ReactElement } from "react";
import {
  fetchAdminOrders,
  setAdminOrderStatus,
  type AdminOrder,
  type OrderStatus,
} from "@/services/orderApi";

const TOKEN_KEY = "aks_admin_orders_token";
const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "تم الاستلام",
  in_progress: "قيد التنفيذ",
  completed: "اكتمل",
  rejected: "مرفوض",
};

export function AdminOrdersPanel(): ReactElement {
  const [token, setToken] = useState<string>(() => {
    try { return window.localStorage.getItem(TOKEN_KEY) ?? ""; } catch { return ""; }
  });
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    if (!token) return;
    const rows = await fetchAdminOrders(token);
    if (rows === null) {
      setError("تعذر جلب الطلبات. تحقق من الرمز وإعدادات السيرفر.");
      setOrders(null);
    } else {
      setError(null);
      setOrders(rows);
    }
  }, [token]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => { void load(); }, 30000);
    return () => { window.clearInterval(id); };
  }, [load]);

  const changeStatus = async (code: string, status: OrderStatus): Promise<void> => {
    if (await setAdminOrderStatus(token, code, status)) { void load(); }
  };

  return (
    <section className="admin-panel" aria-label="طلبات الزبائن">
      <h2>طلبات الزبائن</h2>
      <p>الطلبات تصل هنا داخل التطبيق. أدخل رمز الأدمن مرة واحدة، وتتحدث القائمة كل 30 ثانية.</p>
      <label>
        رمز الأدمن
        <input
          type="password"
          value={token}
          onChange={(e) => {
            setToken(e.target.value);
            try { window.localStorage.setItem(TOKEN_KEY, e.target.value); } catch { /* ignore */ }
          }}
          autoComplete="off"
        />
      </label>
      <button type="button" onClick={() => { void load(); }}>تحديث الطلبات</button>
      {error ? <p role="alert">{error}</p> : null}
      {orders !== null && orders.length === 0 ? <p>لا توجد طلبات بعد.</p> : null}
      <ul>
        {(orders ?? []).map((order) => (
          <li key={order.order_code}>
            <strong className="ltr-value">{order.order_code}</strong>{" "}
            {order.product_name} — {order.offer_label} · {order.amount_label}
            <br />
            المعرف: <span className="ltr-value">{order.account_identifier}</span>
            {order.server ? <> · السيرفر: {order.server}</> : null}
            <br />
            الهاتف: <span className="ltr-value">{order.customer_phone}</span> · الدفع: {order.payment_method}
            {order.receipt_file_name ? <> · الإيصال: {order.receipt_file_name}</> : null}
            <br />
            <label>
              الحالة
              <select
                value={order.status}
                onChange={(e) => { void changeStatus(order.order_code, e.target.value as OrderStatus); }}
              >
                {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((status) => (
                  <option key={status} value={status}>{STATUS_LABEL[status]}</option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
