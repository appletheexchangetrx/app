import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canonicalRequest, normalizeItems, normalizeShippingAddress, sha256Hex } from "../app-orders/domain.ts";

Deno.test("normalizes and merges duplicate product lines", () => {
  assertEquals(normalizeItems([
    { product_id: 10, quantity: 2 }, { product_id: 10, quantity: 3 },
    { product_id: 8, quantity: 1 },
  ]), [{ product_id: 8, quantity: 1 }, { product_id: 10, quantity: 5 }]);
});

Deno.test("rejects invalid item shapes, unsafe IDs and quantities", () => {
  assertThrows(() => normalizeItems([{ product_id: 1, quantity: 0 }]), Error, "invalid_quantity");
  assertThrows(() => normalizeItems([{ product_id: -1, quantity: 1 }]), Error, "invalid_product_id");
  assertThrows(() => normalizeItems([{ product_id: Number.MAX_SAFE_INTEGER + 1, quantity: 1 }]), Error, "invalid_product_id");
  assertThrows(() => normalizeItems([{ product_id: 1, quantity: 1, unit_price: 1 }]), Error, "invalid_item_fields");
  assertThrows(() => normalizeItems([{ product_id: 1, quantity: 60 }, { product_id: 1, quantity: 40 }]), Error, "invalid_quantity");
});

Deno.test("canonical request excludes client money and sorts nested address keys", () => {
  const a = canonicalRequest({ items: [{ product_id: 1, quantity: 1 }], shipping_method: "flat",
    payment_method: "transfer", shipping_address: { city: "KL", name: "A" }, total: 1 });
  const b = canonicalRequest({ items: [{ product_id: 1, quantity: 1 }], shipping_method: "flat",
    payment_method: "transfer", shipping_address: { name: "A", city: "KL" }, total: 99999 });
  assertEquals(a, b);
});

Deno.test("shipping address must be a bounded object", () => {
  assertThrows(() => normalizeShippingAddress([]), Error, "invalid_shipping_address");
  assertThrows(() => normalizeShippingAddress("address"), Error, "invalid_shipping_address");
  assertThrows(() => normalizeShippingAddress({ value: "x".repeat(17000) }), Error, "invalid_shipping_address");
});

Deno.test("SHA-256 uses lowercase hexadecimal", async () => {
  assertEquals(await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
