export type AppProduct = {
  id: number | string;
  item_group_id: string | null;
  title: string;
  color: string | null;
  size: string | null;
  image_link: string | null;
  price: number | string | null;
  sale_price: number | string | null;
  sale_price_effective_date: string | null;
  availability: string | null;
  currency: string | null;
};

export type ValidatedOrderItem = {
  product_id: string;
  item_group_id: string | null;
  title: string;
  color: string | null;
  size: string | null;
  image_link: string | null;
  quantity: number;
  unit_price: string;
  line_total: string;
  currency: "MYR";
};

export type ValidatedOrderItems = {
  items: ValidatedOrderItem[];
  subtotal_cents: number;
  currency: "MYR";
};

export type ShippingAddress = {
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postcode: string;
  country: string;
};

export class OrderInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderInputError";
  }
}

function moneyToCents(value: unknown, field: string): number {
  if (typeof value !== "number" && typeof value !== "string") {
    throw new OrderInputError(`Invalid product ${field}`);
  }
  const raw = String(value).trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(raw)) {
    throw new OrderInputError(`Invalid product ${field}`);
  }
  const [whole, fraction = ""] = raw.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new OrderInputError(`Invalid product ${field}`);
  }
  return cents;
}

export function moneyString(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new OrderInputError("Invalid calculated amount");
  }
  return (cents / 100).toFixed(2);
}

export function validateIdempotencyKey(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  ) {
    throw new OrderInputError("idempotency_key must be a UUID");
  }
  return value.toLowerCase();
}

export function validateShippingAddress(value: unknown): ShippingAddress {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new OrderInputError("shipping_address is required");
  }
  const input = value as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const candidate = input[key];
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
    return "";
  };
  const address: ShippingAddress = {
    full_name: pick("full_name", "name").slice(0, 120),
    phone: pick("phone", "phone_number").replace(/[^0-9+]/g, "").slice(0, 20),
    address_line1: pick("address_line1", "address", "street").slice(0, 300),
    address_line2: pick("address_line2").slice(0, 300) || null,
    city: pick("city", "town").slice(0, 100),
    state: pick("state", "province", "region").slice(0, 100),
    postcode: pick("postcode", "postal_code", "zip").slice(0, 20),
    country: pick("country", "country_code").slice(0, 80),
  };
  if (
    !address.full_name || address.phone.length < 7 || !address.address_line1 ||
    !address.city || !address.state || !address.postcode || !address.country
  ) {
    throw new OrderInputError(
      "shipping_address requires full_name, phone, address_line1, city, state, postcode, and country",
    );
  }
  return address;
}

function effectiveSalePriceCents(product: AppProduct, now: Date): number | null {
  if (product.sale_price === null || product.sale_price === undefined || product.sale_price === "") {
    return null;
  }
  const sale = moneyToCents(product.sale_price, "sale_price");
  const base = moneyToCents(product.price, "price");
  if (sale <= 0 || sale >= base) return null;

  const range = product.sale_price_effective_date?.trim();
  if (range) {
    const parts = range.split("/");
    if (parts.length !== 2) return null;
    const start = Date.parse(parts[0]);
    const end = Date.parse(parts[1]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null;
    const timestamp = now.getTime();
    if (timestamp < start || timestamp > end) return null;
  }
  return sale;
}

export function validateOrderItems(
  rawItems: unknown,
  products: AppProduct[],
  now = new Date(),
): ValidatedOrderItems {
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 100) {
    throw new OrderInputError("items must contain 1-100 entries");
  }

  const productById = new Map(products.map((product) => [String(product.id), product]));
  const seen = new Set<string>();
  const validated: ValidatedOrderItem[] = [];
  let subtotalCents = 0;

  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new OrderInputError("Each item must be an object");
    }
    const input = raw as Record<string, unknown>;
    const idValue = input.product_id ?? input.productId;
    const productId = typeof idValue === "number" && Number.isSafeInteger(idValue)
      ? String(idValue)
      : typeof idValue === "string" && /^\d+$/.test(idValue.trim())
      ? idValue.trim()
      : "";
    if (!productId || productId === "0") {
      throw new OrderInputError("Each item requires a valid product_id");
    }
    if (seen.has(productId)) {
      throw new OrderInputError("Duplicate product_id entries are not allowed");
    }
    seen.add(productId);

    const quantity = input.quantity;
    if (
      typeof quantity !== "number" || !Number.isInteger(quantity) ||
      quantity < 1 || quantity > 99
    ) {
      throw new OrderInputError("Each item quantity must be an integer from 1 to 99");
    }

    const product = productById.get(productId);
    if (!product) throw new OrderInputError(`Product ${productId} is unavailable`);
    if (product.availability !== "in_stock") {
      throw new OrderInputError(`Product ${productId} is not available for purchase`);
    }
    if ((product.currency ?? "").toUpperCase() !== "MYR") {
      throw new OrderInputError("Only MYR products are supported at checkout");
    }

    const basePrice = moneyToCents(product.price, "price");
    const unitPrice = effectiveSalePriceCents(product, now) ?? basePrice;
    const lineTotal = unitPrice * quantity;
    if (!Number.isSafeInteger(lineTotal)) {
      throw new OrderInputError("Order amount is too large");
    }
    subtotalCents += lineTotal;
    if (!Number.isSafeInteger(subtotalCents)) {
      throw new OrderInputError("Order subtotal is too large");
    }

    validated.push({
      product_id: productId,
      item_group_id: product.item_group_id,
      title: product.title,
      color: product.color,
      size: product.size,
      image_link: product.image_link,
      quantity,
      unit_price: moneyString(unitPrice),
      line_total: moneyString(lineTotal),
      currency: "MYR",
    });
  }

  return { items: validated, subtotal_cents: subtotalCents, currency: "MYR" };
}
