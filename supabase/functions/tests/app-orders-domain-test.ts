import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canonicalRequest, normalizeItems, sha256Hex } from "../app-orders/domain.ts";

Deno.test("normalizes and merges duplicate product lines", () => {
  assertEquals(normalizeItems([
    { product_id: 10, quantity: 2 }, { product_id: 10, quantity: 3 },
    { product_id: 8, quantity: 1 },
  ]), [{ product_id: 8, quantity: 1 }, { product_id: 10, quantity: 5 }]);
});

Deno.test("rejects invalid quantities and product identifiers", () => {
  assertThrows(() => normalizeItems([{ product_id: 1, quantity: 0 }]), Error, "invalid_quantity");
  assertThrows(() => normalizeItems([{ product_id: -1, quantity: 1 }]), Error, "invalid_product_id");
});

Deno.test("canonical request excludes all client-provided monetary values", () => {
  const a = canonicalRequest({ items: [{ product_id: 1, quantity: 1 }], shipping_method: "flat",
    payment_method: "transfer", total: 1, subtotal: 1 });
  const b = canonicalRequest({ items: [{ product_id: 1, quantity: 1 }], shipping_method: "flat",
    payment_method: "transfer", total: 99999, subtotal: 99999 });
  assertEquals(a, b);
});

Deno.test("SHA-256 uses lowercase hexadecimal", async () => {
  assertEquals(await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
