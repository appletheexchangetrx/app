import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sha256Hex } from "../app-orders/domain.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const functionUrl = Deno.env.get("APP_ORDERS_FUNCTION_URL") ??
  `${supabaseUrl}/functions/v1/app-orders`;
if (!supabaseUrl || !serviceKey || !anonKey) throw new Error("Local Supabase test environment is incomplete");
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

function randomToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(48))].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function randomPhone(): string {
  return `+601${crypto.randomUUID().replaceAll("-", "").slice(0, 9)}`;
}
async function insertSession(userId: string, token: string, expiresAt: string, revokedAt: string | null = null) {
  const { data, error } = await db.from("app_sessions").insert({
    user_id: userId, token_hash: await sha256Hex(token), expires_at: expiresAt, revoked_at: revokedAt,
  }).select("id").single();
  if (error) throw error;
  return data.id as string;
}
function call(token: string, method = "GET", body?: unknown, key?: string) {
  const headers = new Headers({ apikey: anonKey, authorization: `Bearer ${token}`, "content-type": "application/json" });
  if (key) headers.set("idempotency-key", key);
  return fetch(functionUrl, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
function checkoutBody(shipping: string, discount?: string, spoofUser?: string) {
  return {
    user_id: spoofUser, items: [{ product_id: 990000001, quantity: 1 }],
    shipping_address: { recipient: "Local Integration", city: "Kuala Lumpur" },
    payment_method: "bank_transfer", shipping_method: shipping, discount_code: discount ?? null,
    notes: "local HTTP integration test", subtotal: 0, total: 0,
  };
}

Deno.test("app-orders HTTP: Custom Session, ownership, replay and concurrent coupon usage", async () => {
  const userA = crypto.randomUUID(), userB = crypto.randomUUID();
  const tokenA = randomToken(), tokenB = randomToken(), expiredToken = randomToken(), revokedToken = randomToken();
  const sessions: string[] = [];
  const shippingCode = `it-flat-${crypto.randomUUID().slice(0, 8)}`;
  const couponCode = `ITLAST${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
  try {
    const { error: userError } = await db.from("app_users").insert([
      { id: userA, phone: randomPhone(), full_name: "HTTP Integration A", is_active: true },
      { id: userB, phone: randomPhone(), full_name: "HTTP Integration B", is_active: true },
    ]);
    if (userError) throw userError;
    sessions.push(await insertSession(userA, tokenA, new Date(Date.now() + 3600000).toISOString()));
    sessions.push(await insertSession(userB, tokenB, new Date(Date.now() + 3600000).toISOString()));
    sessions.push(await insertSession(userA, expiredToken, new Date(Date.now() - 60000).toISOString()));
    sessions.push(await insertSession(userA, revokedToken, new Date(Date.now() + 3600000).toISOString(), new Date().toISOString()));

    const { error: productError } = await db.from("app_products").upsert({
      id: 990000001, item_group_id: "phase4-http-test", product_type: "device",
      title: "Phase 4 HTTP Test Product", image_link: "https://example.test/phase4.png",
      price: 100, currency: "MYR", availability: "in_stock",
    }, { onConflict: "id" });
    if (productError) throw productError;
    const { error: shippingError } = await db.from("app_shipping_methods").insert({
      code: shippingCode, name: "HTTP Test Flat", fee: 10, currency: "MYR", is_active: true,
    });
    if (shippingError) throw shippingError;
    const { error: couponError } = await db.from("app_discounts").insert({
      code: couponCode, discount_type: "fixed", discount_value: 5,
      minimum_subtotal: 0, usage_limit: 1, usage_count: 0, is_active: true,
    });
    if (couponError) throw couponError;

    assertEquals((await call("not-a-valid-session")).status, 401, "malformed token must be unauthorized");
    assertEquals((await call(randomToken())).status, 401, "unknown but well-formed token must be unauthorized");
    assertEquals((await call(expiredToken)).status, 401, "expired session must be unauthorized");
    assertEquals((await call(revokedToken)).status, 401, "revoked session must be unauthorized");
    const badJson = await fetch(functionUrl, {
      method: "POST",
      headers: { apikey: anonKey, authorization: `Bearer ${tokenA}`, "content-type": "application/json" },
      body: "{",
    });
    assertEquals(badJson.status, 400, "malformed JSON must return HTTP 400");

    const replayKey = `http-replay-${crypto.randomUUID()}`;
    const identical = checkoutBody(shippingCode, undefined, userB);
    const replayResponses = await Promise.all([
      call(tokenA, "POST", identical, replayKey), call(tokenA, "POST", identical, replayKey),
    ]);
    const replayBodies = await Promise.all(replayResponses.map((r) => r.json()));
    assert(replayResponses.every((r) => r.status === 200 || r.status === 201), "both replay requests must succeed");
    assertEquals(replayBodies[0].data.id, replayBodies[1].data.id, "same key must resolve to one order");
    assertEquals(replayBodies.filter((body) => body.replayed === false).length, 1, "one request creates the order");

    const { data: orderA, error: readAError } = await db.from("app_orders")
      .select("id,user_id").eq("id", replayBodies[0].data.id).single();
    if (readAError) throw readAError;
    assertEquals(orderA.user_id, userA, "POST owner must come from Custom Session, not body user_id");

    const userARead = await call(tokenA);
    assertEquals(userARead.status, 200);
    const userAPayload = await userARead.json();
    assert(userAPayload.data.some((order: { id: string }) => order.id === orderA.id),
      "account A must be able to read its own order");
    const { count: idempotentOrderCount, error: countError } = await db.from("app_orders")
      .select("id", { count: "exact", head: true }).eq("user_id", userA).eq("idempotency_key", replayKey);
    if (countError) throw countError;
    assertEquals(idempotentOrderCount, 1, "concurrent identical requests persist exactly one order");

    const userBRead = await call(tokenB);
    assertEquals(userBRead.status, 200);
    const userBPayload = await userBRead.json();
    assert(!userBPayload.data.some((order: { id: string }) => order.id === orderA.id),
      "account B must not read account A orders");

    const userBPost = await call(tokenB, "POST", checkoutBody(shippingCode, undefined, userA), `http-user-b-${crypto.randomUUID()}`);
    assertEquals(userBPost.status, 201);
    const userBOrder = await userBPost.json();
    assertEquals(userBOrder.data.user_id, userB, "account B order must remain owned by account B");

    const couponResponses = await Promise.all([
      call(tokenA, "POST", checkoutBody(shippingCode, couponCode), `http-coupon-a-${crypto.randomUUID()}`),
      call(tokenA, "POST", checkoutBody(shippingCode, couponCode), `http-coupon-b-${crypto.randomUUID()}`),
    ]);
    assertEquals(couponResponses.filter((r) => r.status === 201).length, 1,
      "only one concurrent checkout may consume the last coupon use");
    assertEquals(couponResponses.filter((r) => r.status === 400).length, 1,
      "the losing coupon request must be rejected");
    const { data: coupon, error: couponReadError } = await db.from("app_discounts")
      .select("usage_count").eq("code", couponCode).single();
    if (couponReadError) throw couponReadError;
    assertEquals(coupon.usage_count, 1, "coupon usage increments exactly once");
  } finally {
    await db.from("app_orders").delete().in("user_id", [userA, userB]);
    if (sessions.length) await db.from("app_sessions").delete().in("id", sessions);
    await db.from("app_discounts").delete().eq("code", couponCode);
    await db.from("app_shipping_methods").delete().eq("code", shippingCode);
    await db.from("app_products").delete().eq("id", 990000001);
    await db.from("app_users").delete().in("id", [userA, userB]);
  }
});
