import type { Product } from '../types/product'
import { getEffectivePrice } from './currency'

export type CartStorageItem = {
  productId: string
  quantity: number
}

export type ResolvedCartItem = {
  productId: string
  quantity: number
  product: Product
  unitPrice: number
  originalUnitPrice: number | null
  lineTotal: number
}

export type CartTotals = {
  itemCount: number
  subtotal: number
  discount: number
  shippingFee: number
  total: number
  currency: string
}

export function resolveCartItems(
  entries: CartStorageItem[],
  lookupProduct: (id: string) => Product | undefined,
): ResolvedCartItem[] {
  const resolved: ResolvedCartItem[] = []

  for (const entry of entries) {
    const product = lookupProduct(entry.productId)
    if (!product) continue
    const qty = Math.max(1, Math.floor(entry.quantity))
    const priceInfo = getEffectivePrice(product)
    resolved.push({
      productId: String(product.id),
      quantity: qty,
      product,
      unitPrice: priceInfo.current,
      originalUnitPrice: priceInfo.original,
      lineTotal: priceInfo.current * qty,
    })
  }

  return resolved
}

export function calculateCartTotals(
  items: ResolvedCartItem[],
  options?: { discount?: number; shippingFee?: number },
): CartTotals {
  let itemCount = 0
  let subtotal = 0
  let currency = 'MYR'

  for (const item of items) {
    itemCount += item.quantity
    subtotal += item.lineTotal
    if (item.product.currency) {
      currency = item.product.currency
    }
  }

  const discount = Math.max(0, Number(options?.discount ?? 0) || 0)
  const shippingFee = Math.max(0, Number(options?.shippingFee ?? 0) || 0)
  const total = Math.max(0, subtotal - discount + shippingFee)

  return {
    itemCount,
    subtotal,
    discount,
    shippingFee,
    total,
    currency,
  }
}
