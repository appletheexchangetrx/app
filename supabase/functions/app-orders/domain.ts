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
    if (!raw || typeof raw !== "object") throw new Error("invalid_item");
    const item = raw as Record<string, unknown>;
    const id = Number(item.product_id);
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error("invalid_product_id");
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

export function canonicalRequest(value: Record<string, unknown>): string {
  return JSON.stringify({
    items: normalizeItems(value.items),
    shipping_address: value.shipping_address ?? {},
    payment_method: String(value.payment_method ?? ""),
    shipping_method: String(value.shipping_method ?? ""),
    discount_code: String(value.discount_code ?? "").trim().toUpperCase(),
    notes: value.notes ?? null,
  });
}
