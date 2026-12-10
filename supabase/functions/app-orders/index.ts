import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canonicalRequest, normalizeItems, normalizeShippingAddress, sha256Hex } from "./domain.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!["GET", "POST"].includes(req.method)) return respond({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  if (!key) {
    const rawKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (rawKeys) { try { key = JSON.parse(rawKeys).default; } catch { /* invalid optional fallback */ } }
  }
  if (!url || !key) return respond({ error: "server_configuration_error" }, 500);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const authorization = req.headers.get("authorization") ?? "";
    const token = authorization.match(/^Bearer ([A-Za-z0-9_-]{40,100})$/)?.[1];
    if (!token) return respond({ error: "unauthorized" }, 401);
    const tokenHash = await sha256Hex(token);
    const { data: session, error: sessionError } = await db.from("app_sessions")
      .select("id,user_id,expires_at,revoked_at,app_users!inner(id,phone,is_active)")
      .eq("token_hash", tokenHash).is("revoked_at", null).gt("expires_at", new Date().toISOString())
      .maybeSingle();
    const relatedUsers = session?.app_users;
    const user = (Array.isArray(relatedUsers) ? relatedUsers[0] : relatedUsers) as
      { id: string; phone: string; is_active: boolean } | null;
    if (sessionError || !session || !user?.is_active) return respond({ error: "unauthorized" }, 401);

    // Activity timestamp is best-effort; authorization never depends on this write.
    const { error: activityError } = await db.from("app_sessions")
      .update({ last_used_at: new Date().toISOString() }).eq("id", session.id);
    if (activityError) console.error("app-orders: failed to update session activity");

    if (req.method === "GET") {
      const orderNumber = new URL(req.url).searchParams.get("order_number");
      let query = db.from("app_orders")
        .select("id,order_number,user_id,user_phone,items,shipping_address,payment,tracking,subtotal,discount,shipping_fee,total,currency,status,payment_status,notes,created_at,updated_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
      if (orderNumber) query = query.eq("order_number", orderNumber.slice(0, 80));
      const { data, error } = await query;
      if (error) {
        console.error("app-orders: order listing failed", error);
        return respond({ error: "orders_read_failed" }, 500);
      }
      return respond({ data: data ?? [] });
    }

    let body: unknown;
    try { body = await req.json(); } catch { return respond({ error: "invalid_json" }, 400); }
    if (!isRecord(body)) return respond({ error: "invalid_json_body" }, 400);

    const items = normalizeItems(body.items);
    const shippingAddress = normalizeShippingAddress(body.shipping_address ?? {});
    const paymentObject = isRecord(body.payment) ? body.payment : {};
    const paymentValue = body.payment_method ?? paymentObject.method;
    const request = {
      items,
      shipping_address: shippingAddress,
      payment_method: typeof paymentValue === "string" ? paymentValue.trim() : "",
      shipping_method: typeof body.shipping_method === "string" ? body.shipping_method.trim() : "",
      discount_code: typeof body.discount_code === "string" ? body.discount_code.trim() : "",
      notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : null,
    };
    if (!request.payment_method || request.payment_method.length > 64 ||
        !request.shipping_method || request.shipping_method.length > 80) {
      return respond({ error: "payment_and_shipping_method_required" }, 400);
    }
    const idempotencyHeader = req.headers.get("idempotency-key");
    const idempotencyKey = idempotencyHeader ??
      (typeof body.idempotency_key === "string" ? body.idempotency_key : "");
    if (idempotencyKey !== idempotencyKey.trim() ||
        idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      return respond({ error: "valid_idempotency_key_required" }, 400);
    }

    const requestHash = await sha256Hex(canonicalRequest(request));
    const { data, error } = await db.rpc("app_create_order_phase4", {
      p_user_id: user.id,
      p_items: request.items,
      p_shipping_address: request.shipping_address,
      p_payment_method: request.payment_method,
      p_shipping_method: request.shipping_method,
      p_discount_code: request.discount_code || null,
      p_notes: request.notes,
      p_idempotency_key: idempotencyKey,
      p_request_hash: requestHash,
      p_session_id: session.id,
    });
    if (error) {
      const message = error.message ?? "";
      if (message.includes("idempotency_conflict")) return respond({ error: "idempotency_conflict" }, 409);
      if (message.includes("session_invalid") || message.includes("user_inactive_or_missing")) {
        return respond({ error: "unauthorized" }, 401);
      }
      if (["invalid_", "unavailable"].some((part) => message.includes(part))) {
        return respond({ error: message.split(":")[0] }, 400);
      }
      console.error("app-orders: checkout RPC failed", error);
      return respond({ error: "checkout_failed" }, 500);
    }
    const replayed = Boolean(data?.replayed);
    return respond({ data: data?.order, replayed }, replayed ? 200 : 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "request_failed";
    if (message.startsWith("invalid_")) return respond({ error: message }, 400);
    console.error("app-orders: request failed", error);
    return respond({ error: "request_failed" }, 500);
  }
});
