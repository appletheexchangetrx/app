import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canonicalRequest, normalizeItems, sha256Hex } from "./domain.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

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
    const user = (Array.isArray(relatedUsers) ? relatedUsers[0] : relatedUsers) as { id: string; phone: string; is_active: boolean } | null;
    if (sessionError || !session || !user?.is_active) return respond({ error: "unauthorized" }, 401);
    await db.from("app_sessions").update({ last_used_at: new Date().toISOString() }).eq("id", session.id);

    if (req.method === "GET") {
      const orderNumber = new URL(req.url).searchParams.get("order_number");
      let query = db.from("app_orders").select("*").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(100);
      if (orderNumber) query = query.eq("order_number", orderNumber);
      const { data, error } = await query;
      if (error) throw error;
      return respond({ data: data ?? [] });
    }

    const body = await req.json() as Record<string, unknown>;
    const items = normalizeItems(body.items);
    const request = {
      items,
      shipping_address: body.shipping_address ?? {},
      payment_method: String(body.payment_method ?? (body.payment && typeof body.payment === "object" ? (body.payment as Record<string, unknown>).method : "") ?? "").trim(),
      shipping_method: String(body.shipping_method ?? "").trim(),
      discount_code: String(body.discount_code ?? "").trim(),
      notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : null,
    };
    if (!request.payment_method || !request.shipping_method) {
      return respond({ error: "payment_and_shipping_method_required" }, 400);
    }
    const idempotencyKey = req.headers.get("idempotency-key") ??
      (typeof body.idempotency_key === "string" ? body.idempotency_key : "");
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      return respond({ error: "valid_idempotency_key_required" }, 400);
    }
    const canonical = canonicalRequest(request);
    const requestHash = await sha256Hex(canonical);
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
    });
    if (error) {
      const conflict = error.message?.includes("idempotency_conflict");
      const invalid = ["invalid_", "unavailable", "user_inactive"].some((s) => error.message?.includes(s));
      return respond({ error: error.message ?? "checkout_failed" }, conflict ? 409 : invalid ? 400 : 500);
    }
    const replayed = Boolean(data?.replayed);
    return respond({ data: data?.order, replayed }, replayed ? 200 : 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "request_failed";
    return respond({ error: message }, message.startsWith("invalid_") ? 400 : 500);
  }
});
