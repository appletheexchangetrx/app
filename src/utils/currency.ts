import type { Product } from '../types/product'

export function parseNumericPrice(
  value: number | string | null | undefined,
): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.-]/g, '')
    if (!cleaned) return null
    const parsed = Number(cleaned)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }
  return null
}

export function getEffectivePrice(
  product: Pick<Product, 'price' | 'sale_price'>,
): {
  current: number
  original: number | null
  isOnSale: boolean
} {
  const base = parseNumericPrice(product.price) ?? 0
  const sale = parseNumericPrice(product.sale_price)

  if (sale !== null && sale > 0 && sale < base) {
    return {
      current: sale,
      original: base,
      isOnSale: true,
    }
  }

  return {
    current: base,
    original: null,
    isOnSale: false,
  }
}

export function formatCurrency(amount: number, currency = 'MYR'): string {
  const safeCurrency = (currency || 'MYR').trim().toUpperCase()
  const safeAmount = Number.isFinite(amount) ? amount : 0

  try {
    return new Intl.NumberFormat('en-MY', {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: Number.isInteger(safeAmount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(safeAmount)
  } catch {
    return `${safeCurrency} ${safeAmount.toLocaleString('en-MY')}`
  }
}
