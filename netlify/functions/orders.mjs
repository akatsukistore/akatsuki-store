// Akatsuki-Store in-app orders. No wallet, no automatic payment.
// Env (Netlify > Site settings > Environment variables):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  (server only, never in client)
//   ADMIN_ORDERS_TOKEN                       (owner token for admin list/status)
//   TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID    (optional owner notification)
//   ORDER_NOTIFY_WEBHOOK_URL                 (optional generic webhook: email relay etc.)
// WhatsApp sending is NOT faked: it needs WhatsApp Business API; owner is
// notified via admin orders page polling + optional Telegram/webhook.
const ETA_MINUTES = 5;
const STATUSES = ["received", "in_progress", "completed", "rejected"];

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
async function sb(path, init = {}) {
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "content-type": "application/json",
      prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) throw new Error(`db ${res.status}`);
  return data;
}
function clean(v, max = 200) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
async function catalogPrice(origin, productId, offerId) {
  const res = await fetch(`${origin}/store-data.json`);
  if (!res.ok) throw new Error("catalog unavailable");
  const data = await res.json();
  const products = data.products || data.catalog?.products || [];
  const product = products.find((p) => p.id === productId);
  if (!product || product.available === false) return null;
  const offer = (product.offers || []).find((o) => o.id === offerId);
  if (!offer) return null;
  return { product, offer };
}
async function notify(order) {
  const text = `طلب جديد ${order.order_code}\n${order.product_name} — ${order.offer_label}\n${order.amount_label}\nالدفع: ${order.payment_method}\nالمعرف: ${order.account_identifier}${order.server ? `\nالسيرفر: ${order.server}` : ""}\nالهاتف: ${order.customer_phone}`;
  const jobs = [];
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    jobs.push(fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text }),
    }).catch(() => null));
  }
  if (process.env.ORDER_NOTIFY_WEBHOOK_URL) {
    jobs.push(fetch(process.env.ORDER_NOTIFY_WEBHOOK_URL, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "new_order", text, order }),
    }).catch(() => null));
  }
  await Promise.all(jobs);
}
function publicOrder(o) {
  return {
    orderCode: o.order_code, status: o.status, etaMinutes: ETA_MINUTES,
    productName: o.product_name, offerLabel: o.offer_label,
    amountLabel: o.amount_label, createdAt: o.created_at, updatedAt: o.updated_at,
  };
}

export default async function handler(req) {
  const url = new URL(req.url);
  if (!configured()) {
    return json(503, { error: "orders_not_configured", preview: true, etaMinutes: ETA_MINUTES });
  }
  try {
    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      // Admin status change
      if (body.action === "set_status") {
        if (!process.env.ADMIN_ORDERS_TOKEN || req.headers.get("x-admin-token") !== process.env.ADMIN_ORDERS_TOKEN) {
          return json(401, { error: "unauthorized" });
        }
        if (!STATUSES.includes(body.status)) return json(400, { error: "bad_status" });
        const rows = await sb(`orders?order_code=eq.${encodeURIComponent(clean(body.orderCode, 40))}`, {
          method: "PATCH",
          body: JSON.stringify({ status: body.status, updated_at: new Date().toISOString() }),
        });
        if (!rows?.length) return json(404, { error: "not_found" });
        return json(200, { order: publicOrder(rows[0]) });
      }
      // Create order: price re-validated server-side from catalog
      const productId = clean(body.productId, 120);
      const offerId = clean(body.offerId, 120);
      const accountIdentifier = clean(body.accountIdentifier, 160);
      const customerPhone = clean(body.customerPhone, 40);
      const paymentMethod = clean(body.paymentMethod, 80);
      if (!productId || !offerId || !accountIdentifier || !customerPhone || !paymentMethod) {
        return json(400, { error: "missing_fields" });
      }
      const found = await catalogPrice(url.origin, productId, offerId);
      if (!found) return json(400, { error: "unknown_offer" });
      const orderCode = "AKS-" + Math.random().toString(36).slice(2, 8).toUpperCase();
      const receipt = typeof body.receiptDataUrl === "string" && body.receiptDataUrl.startsWith("data:image/")
        ? body.receiptDataUrl.slice(0, 2_500_000) : null;
      const rows = await sb("orders", {
        method: "POST",
        body: JSON.stringify({
          order_code: orderCode, status: "received",
          product_id: productId, product_name: found.product.name,
          offer_id: offerId, offer_label: found.offer.label,
          amount_label: found.offer.price,
          account_identifier: accountIdentifier,
          customer_email: clean(body.customerEmail, 160) || null,
          server: clean(body.server, 120) || null,
          customer_phone: customerPhone, payment_method: paymentMethod,
          receipt_file_name: clean(body.receiptFileName, 200) || null,
          receipt_data_url: receipt,
        }),
      });
      const order = rows[0];
      await notify(order);
      return json(201, { order: publicOrder(order) });
    }
    if (req.method === "GET") {
      if (url.searchParams.get("admin") === "1") {
        if (!process.env.ADMIN_ORDERS_TOKEN || req.headers.get("x-admin-token") !== process.env.ADMIN_ORDERS_TOKEN) {
          return json(401, { error: "unauthorized" });
        }
        const rows = await sb("orders?select=*&order=created_at.desc&limit=100");
        return json(200, { orders: rows });
      }
      const code = clean(url.searchParams.get("code") || "", 40);
      if (!code) return json(400, { error: "missing_code" });
      const rows = await sb(`orders?order_code=eq.${encodeURIComponent(code)}&select=*`);
      if (!rows?.length) return json(404, { error: "not_found" });
      return json(200, { order: publicOrder(rows[0]) });
    }
    return json(405, { error: "method_not_allowed" });
  } catch (e) {
    return json(500, { error: "server_error" });
  }
}
export const config = { path: "/.netlify/functions/orders" };
