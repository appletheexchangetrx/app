const MAX_PRODUCT_ID = Number.MAX_SAFE_INTEGER;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (isRecord(value)) {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function normalizeItems(input: unknown): Array<{ product_id: number; quantity: number }> {
  if (!Array.isArray(input) || input.length < 1 || input.length > 100) {
    throw new Error("invalid_items");
  }
  const merged = new Map<number, number>();
  for (const raw of input) {
    if (!isRecord(raw)) throw new Error("invalid_item");
    if (Object.keys(raw).some((key) => !["product_id", "quantity"].includes(key))) {
      throw new Error("invalid_item_fields");
    }
    const id = typeof raw.product_id === "number" ? raw.product_id : Number.NaN;
    const quantity = typeof raw.quantity === "number" ? raw.quantity : Number.NaN;
    if (!Number.isSafeInteger(id) || id <= 0 || id > MAX_PRODUCT_ID) {
      throw new Error("invalid_product_id");
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error("invalid_quantity");
    }
    const next = (merged.get(id) ?? 0) + quantity;
    if (next > 99) throw new Error("invalid_quantity");
    merged.set(id, next);
  }
  return [...merged.entries()].sort(([a], [b]) => a - b)
    .map(([product_id, quantity]) => ({ product_id, quantity }));
}

export function normalizeShippingAddress(input: unknown): Record<string, unknown> {
  if (!isRecord(input)) throw new Error("invalid_shipping_address");
  const serialized = JSON.stringify(stableValue(input));
  if (new TextEncoder().encode(serialized).length > 16_384) {
    throw new Error("invalid_shipping_address");
  }
  return stableValue(input) as Record<string, unknown>;
}

export function canonicalRequest(value: Record<string, unknown>): string {
  const paymentMethod = typeof value.payment_method === "string" ? value.payment_method.trim() : "";
  const shippingMethod = typeof value.shipping_method === "string" ? value.shipping_method.trim() : "";
  const discountCode = typeof value.discount_code === "string" ? value.discount_code.trim().toUpperCase() : "";
  const notes = typeof value.notes === "string" ? value.notes.slice(0, 2000) : null;
  return JSON.stringify(stableValue({
    items: normalizeItems(value.items),
    shipping_address: normalizeShippingAddress(value.shipping_address ?? {}),
    payment_method: paymentMethod,
    shipping_method: shippingMethod,
    discount_code: discountCode,
    notes,
  }));
}
