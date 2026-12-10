import type { Product, ProductGroup } from '../types/product'
import { getEffectivePrice } from './currency'

const CATEGORY_LABELS: Record<string, string> = {
  mac: 'Mac',
  ipad: 'iPad',
  iphone: 'iPhone',
  applewatch: 'Apple Watch',
  music: 'Audio & Music',
}

export function getCategoryLabel(productType: string | null | undefined): string {
  if (!productType) return 'Lainnya'
  const normalized = productType.trim().toLowerCase()
  if (CATEGORY_LABELS[normalized]) {
    return CATEGORY_LABELS[normalized]
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

export function isValidImageUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()
  return trimmed.startsWith('https://') || trimmed.startsWith('http://')
}

export function getProductGalleryImages(product: Product): string[] {
  const urls: string[] = []
  if (isValidImageUrl(product.image_link)) {
    urls.push(product.image_link.trim())
  }
  if (Array.isArray(product.additional_image_links)) {
    for (const extra of product.additional_image_links) {
      if (isValidImageUrl(extra) && !urls.includes(extra.trim())) {
        urls.push(extra.trim())
      }
    }
  }
  return urls
}

export function groupProductsByItemGroup(products: Product[]): ProductGroup[] {
  const map = new Map<string, Product[]>()

  for (const product of products) {
    const key =
      product.item_group_id && product.item_group_id.trim().length > 0
        ? product.item_group_id.trim()
        : `single:${String(product.id)}`
    const list = map.get(key)
    if (list) {
      list.push(product)
    } else {
      map.set(key, [product])
    }
  }

  const groups: ProductGroup[] = []

  for (const [groupId, variants] of map.entries()) {
    const primaryVariant =
      variants.find((v) => v.availability === 'in_stock') ?? variants[0]

    const colors: string[] = []
    const sizes: string[] = []
    let minPrice = Number.POSITIVE_INFINITY
    let maxPrice = 0
    let hasSale = false

    for (const variant of variants) {
      if (variant.color && !colors.includes(variant.color)) {
        colors.push(variant.color)
      }
      if (variant.size && !sizes.includes(variant.size)) {
        sizes.push(variant.size)
      }
      const priceInfo = getEffectivePrice(variant)
      if (priceInfo.current < minPrice) minPrice = priceInfo.current
      if (priceInfo.current > maxPrice) maxPrice = priceInfo.current
      if (priceInfo.isOnSale) hasSale = true
    }

    if (!Number.isFinite(minPrice)) minPrice = 0

    groups.push({
      groupId,
      title: primaryVariant.title,
      productType: primaryVariant.product_type,
      brand: primaryVariant.brand,
      currency: primaryVariant.currency || 'MYR',
      primaryVariant,
      variants,
      colors,
      sizes,
      minPrice,
      maxPrice,
      hasSale,
    })
  }

  return groups
}

export function findMatchingVariant(
  variants: Product[],
  selection: { color?: string | null; size?: string | null },
): Product | undefined {
  if (!variants.length) return undefined

  const { color, size } = selection

  const exactMatch = variants.find(
    (v) =>
      (color === undefined || v.color === color) &&
      (size === undefined || v.size === size),
  )
  if (exactMatch) return exactMatch

  if (color !== undefined) {
    const colorMatch = variants.find((v) => v.color === color)
    if (colorMatch) return colorMatch
  }

  if (size !== undefined) {
    const sizeMatch = variants.find((v) => v.size === size)
    if (sizeMatch) return sizeMatch
  }

  return variants[0]
}

export function findProductAndGroupById(
  groups: ProductGroup[],
  productId: string | number,
): { group: ProductGroup; variant: Product } | undefined {
  const targetId = String(productId)
  for (const group of groups) {
    const variant = group.variants.find((v) => String(v.id) === targetId)
    if (variant) {
      return { group, variant }
    }
  }
  return undefined
}
