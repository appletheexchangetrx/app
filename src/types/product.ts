export type Product = {
  id: number | string
  item_group_id: string | null
  product_type: string | null
  title: string
  color: string | null
  image_link: string | null
  size: string | null
  price: number | string
  description: string | null
  brand: string | null
  currency: string
  sale_price: number | string | null
  sale_price_effective_date?: string | null
  availability: string | null
  condition: string | null
  link?: string | null
  additional_image_links: string[] | null
  mpn?: string | null
  gtin?: string | null
  google_product_category?: string | null
  created_at?: string | null
  updated_at?: string | null
  last_synced_at?: string | null
  custom_label_0: string | null
  custom_number_0: number | null
  custom_data: Record<string, unknown> | null
}

export type ProductPagination = {
  total: number
  limit: number
  offset: number
  has_more: boolean
}

export type ProductsApiResponse = {
  success: boolean
  data: Product[]
  pagination?: ProductPagination
  error?: string
}

export type ProductQueryParams = {
  limit?: number
  offset?: number
  product_type?: string
  item_group_id?: string
  q?: string
}

export type AppProduct = Product

export type ProductGroup = {
  groupId: string
  title: string
  productType: string | null
  brand: string | null
  currency: string
  primaryVariant: Product
  variants: Product[]
  colors: string[]
  sizes: string[]
  minPrice: number
  maxPrice: number
  hasSale: boolean
}
