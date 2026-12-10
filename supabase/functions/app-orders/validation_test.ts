import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  moneyString,
  validateIdempotencyKey,
  validateOrderItems,
  validateShippingAddress,
  type AppProduct,
} from "./validation.ts";

const product: AppProduct = {
  id: 101,
  item_group_id: "iphone-17",
  title: "iPhone Test",
  color: "Black",
  size: "256GB",
  image_link: "https://example.test/iphone.png",
  price: "100.00",
  sale_price: "90.00",
  sale_price_effective_date: null,
  availability: "in_stock",
  currency: "MYR",
};

const address = {
  full_name: "Phase 7 Test",
  phone: "+60123456789",
  address_line1: "1 Test Street",
  city: "Kuala Lumpur",
  state: "Wilayah Persekutuan",
  postcode: "50000",
  country: "Malaysia",
};

Deno.test("validates UUID idempotency keys", () => {
  assertEquals(
    validateIdempotencyKey("123e4567-e89b-42d3-a456-426614174000"),
    "123e4567-e89b-42d3-a456-426614174000",
  );
  assertThrows(() => validateIdempotencyKey("not-a-uuid"));
});

Deno.test("requires a complete shipping address", () => {
  assertEquals(validateShippingAddress(address).postcode, "50000");
  assertThrows(() => validateShippingAddress({ full_name: "Incomplete" }));
});

Deno.test("calculates server-side line totals from catalog price", () => {
  const result = validateOrderItems([{ product_id: 101, quantity: 2 }], [product]);
  assertEquals(result.subtotal_cents, 18000);
  assertEquals(result.items[0].unit_price, "90.00");
  assertEquals(result.items[0].line_total, "180.00");
  assertEquals(moneyString(result.subtotal_cents), "180.00");
});

Deno.test("ignores an expired sale price and uses the catalog base price", () => {
  const expired = {
    ...product,
    sale_price_effective_date: "2020-01-01T00:00:00Z/2020-01-02T00:00:00Z",
  };
  const result = validateOrderItems(
    [{ product_id: 101, quantity: 1 }],
    [expired],
    new Date("2026-12-10T00:00:00Z"),
  );
  assertEquals(result.subtotal_cents, 10000);
});

Deno.test("rejects unavailable products and unknown product IDs", () => {
  assertThrows(() => validateOrderItems([{ product_id: 101, quantity: 1 }], [
    { ...product, availability: "out_of_stock" },
  ]));
  assertThrows(() => validateOrderItems([{ product_id: 999, quantity: 1 }], [product]));
});

Deno.test("rejects invalid quantities and duplicate product IDs", () => {
  assertThrows(() => validateOrderItems([{ product_id: 101, quantity: 0 }], [product]));
  assertThrows(() => validateOrderItems([
    { product_id: 101, quantity: 1 },
    { product_id: 101, quantity: 2 },
  ], [product]));
});
