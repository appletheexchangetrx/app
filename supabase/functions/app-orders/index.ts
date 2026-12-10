import { createClient } from "npm:@supabase/supabase-js@2";
import {
  OrderInputError,
  validateOrderItems,
  validateShippingAddress,
  type AppProduct,
} from "./validation.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

const db = () => {
  const url = Deno.env.get("SUPABASE_URL");
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  if (!key) {
    const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (raw) {
      try { key = JSON.parse(raw).default; } catch { /* no usable secret */ }
    }
  }
  if (!url || !key) throw new Error("Supabase server credentials are not configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
};

const encoder = new TextEncoder();
const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const hashToken = async (token: string) =>
  toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(token))));

async function authenticate(req: Request, supabase: ReturnType<typeof db>) {
  const match = /^Bearer ([A-Za-z0-9_-]{40,100})$/.exec(req.headers.get("Authorization") ?? "");
  if (!match) return null;
  const { data, error } = await supabase.from("app_sessions")
    .select("id,user_id,expires_at,revoked_at,app_users!inner(id,phone,is_active)")
    .eq("token_hash", await hashToken(match[1]))
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error || !data || !data.app_users?.is_active) return null;
  return {
    session_id: data.id as string,
    user_id: data.user_id as string,
    phone: data.app_users.phone as string,
  };
}

async function parseBody(req: Request) {
  try { return await req.json(); } catch { return null; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET" && req.method !== "POST") {
    return reply({ error: "Method not allowed" }, 405);
  }

  try {
    const supabase = db();
    const auth = await authenticate(req, supabase);
    if (!auth) return reply({ error: "Unauthorized: valid session required" }, 401);

    const { error: sessionUpdateError } = await supabase.from("app_sessions")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", auth.session_id);
    if (sessionUpdateError) throw sessionUpdateError;

    if (req.method === "GET") {
      const url = new URL(req.url);
      const orderId = url.searchParams.get("id");
      const orderNumber = url.searchParams.get("order_number");

      if (orderId) {
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if (!uuid.test(orderId)) return reply({ error: "Invalid order id" }, 400);
        const { data, error } = await supabase.from("app_orders")
          .select("*").eq("id", orderId).eq("user_id", auth.user_id).maybeSingle();
        if (error) throw error;
        if (!data) return reply({ error: "Order not found" }, 404);
        return reply({ data });
      }

      let query = supabase.from("app_orders")
        .select("id,order_number,user_id,user_phone,items,shipping_address,payment,tracking,subtotal,discount,shipping_fee,total,currency,status,payment_status,notes,created_at,updated_at")
        .eq("user_id", auth.user_id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (orderNumber) query = query.eq("order_number", orderNumber.slice(0, 80));
      const { data, error } = await query;
      if (error) throw error;
      return reply({ data });
    }

    const body = await parseBody(req);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ error: "Invalid JSON body" }, 400);
    }

    let shippingAddress;
    try {
      shippingAddress = validateShippingAddress((body as Record<string, unknown>).shipping_address);
    } catch (error) {
      if (error instanceof OrderInputError) return reply({ error: error.message }, 400);
      throw error;
    }

    const rawItems = (body as Record<string, unknown>).items;
    if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 100) {
      return reply({ error: "items must contain 1-100 entries" }, 400);
    }

    const requestedIds = rawItems.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return "";
      const record = item as Record<string, unknown>;
      const nestedProduct = record.product && typeof record.product === "object"
        ? record.product as Record<string, unknown>
        : null;
      const value = record.product_id ?? record.productId ?? record.id ?? nestedProduct?.id;
      if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
      if (typeof value === "string" && /^\d+$/.test(value.trim())) return value.trim();
      return "";
    });
    if (requestedIds.some((id) => !id)) {
      return reply({ error: "Each item requires a valid product_id" }, 400);
    }

    const requestedOrderNumber = (body as Record<string, unknown>).order_number;
    const orderNumber = typeof requestedOrderNumber === "string" && requestedOrderNumber.trim()
      ? requestedOrderNumber.trim().slice(0, 80)
      : `TRX-${crypto.randomUUID().toUpperCase()}`;
    const { data: existing, error: existingError } = await supabase.from("app_orders")
      .select("*").eq("order_number", orderNumber).maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      if (existing.user_id !== auth.user_id) {
        return reply({ error: "Idempotency key has already been used" }, 409);
      }
      return reply({ data: existing, idempotent_replay: true }, 200);
    }

    const uniqueIds = [...new Set(requestedIds)];
    const { data: products, error: productsError } = await supabase.from("app_products")
      .select("id,item_group_id,title,color,size,image_link,price,sale_price,sale_price_effective_date,availability,currency")
      .in("id", uniqueIds);
    if (productsError) throw productsError;

    let validated;
    try {
      validated = validateOrderItems(rawItems, (products ?? []) as AppProduct[]);
    } catch (error) {
      if (error instanceof OrderInputError) return reply({ error: error.message }, 400);
      throw error;
    }

    // Shipping fees and discounts are fixed at zero until a trusted server-side
    // shipping/discount policy exists. Client-supplied totals are never accepted.
    const shippingFeeCents = 0;
    const discountCents = 0;
    const totalCents = validated.subtotal_cents + shippingFeeCents - discountCents;
    const notesValue = (body as Record<string, unknown>).notes;
    const notes = typeof notesValue === "string" ? notesValue.trim().slice(0, 1000) || null : null;

    const row = {
      user_id: auth.user_id,
      user_phone: auth.phone,
      order_number: orderNumber,
      items: validated.items,
      shipping_address: shippingAddress,
      payment: { method: "pending", status: "unpaid" },
      subtotal: (validated.subtotal_cents / 100).toFixed(2),
      discount: (discountCents / 100).toFixed(2),
      shipping_fee: (shippingFeeCents / 100).toFixed(2),
      total: (totalCents / 100).toFixed(2),
      currency: validated.currency,
      status: "pending",
      payment_status: "unpaid",
      notes,
    };

    const { data, error } = await supabase.from("app_orders").insert(row).select("*").single();
    if (error?.code === "23505") {
      const { data: replay, error: replayError } = await supabase.from("app_orders")
        .select("*").eq("order_number", orderNumber).maybeSingle();
      if (replayError) throw replayError;
      if (replay?.user_id === auth.user_id) {
        return reply({ data: replay, idempotent_replay: true }, 200);
      }
      return reply({ error: "Idempotency key has already been used" }, 409);
    }
    if (error) throw error;
    return reply({ data, idempotent_replay: false }, 201);
  } catch (error) {
    console.error("app-orders request failed:", error);
    return reply({ error: "Unable to process order request" }, 500);
  }
});
