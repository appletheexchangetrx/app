import { ApiClientError, edgeRequest, isRecord } from '../lib/api-client'
import type { ApiErrorCode } from '../types/api.types'
import type {
  Product,
  ProductPagination,
  ProductQueryParams,
  ProductsApiResponse,
} from '../types/product'

export type ProductServiceErrorCode = ApiErrorCode

export class ProductServiceError extends Error {
  code: ProductServiceErrorCode
  status?: number

  constructor(
    message: string,
    code: ProductServiceErrorCode,
    status?: number,
  ) {
    super(message)
    this.name = 'ProductServiceError'
    this.code = code
    this.status = status
  }
}

const PRODUCTS_PATH = '/app-get-products'
const DEFAULT_PAGE_LIMIT = 500

function isProductRecord(value: unknown): value is Product {
  if (!isRecord(value)) return false
  const validId = typeof value.id === 'number' || typeof value.id === 'string'
  const validTitle = typeof value.title === 'string'
  const validPrice =
    typeof value.price === 'number' || typeof value.price === 'string'
  return validId && validTitle && validPrice
}

export async function fetchProductsPage(
  options?: ProductQueryParams & { signal?: AbortSignal },
): Promise<{ products: Product[]; pagination: ProductPagination }> {
  const limit = options?.limit ?? DEFAULT_PAGE_LIMIT
  const offset = options?.offset ?? 0

  try {
    const payload = await edgeRequest<Partial<ProductsApiResponse>>(
      PRODUCTS_PATH,
      {
        method: 'GET',
        query: {
          limit,
          offset,
          product_type: options?.product_type,
          item_group_id: options?.item_group_id,
          q: options?.q,
        },
        signal: options?.signal,
      },
    )

    if (!isRecord(payload) || !Array.isArray(payload.data)) {
      throw new ProductServiceError(
        'Respons katalog produk tidak valid.',
        'INVALID_RESPONSE',
      )
    }

    const products = payload.data.filter(isProductRecord)
    const pagination: ProductPagination = {
      total: payload.pagination?.total ?? products.length,
      limit: payload.pagination?.limit ?? limit,
      offset: payload.pagination?.offset ?? offset,
      has_more: Boolean(payload.pagination?.has_more),
    }

    return { products, pagination }
  } catch (error) {
    if (error instanceof ProductServiceError) throw error
    if (error instanceof ApiClientError) {
      throw new ProductServiceError(error.message, error.code, error.status)
    }
    throw new ProductServiceError(
      'Tidak dapat terhubung ke server produk. Periksa koneksi internet Anda.',
      'NETWORK',
    )
  }
}

export async function fetchAllProducts(options?: {
  product_type?: string
  item_group_id?: string
  q?: string
  signal?: AbortSignal
}): Promise<{ products: Product[]; pagination: ProductPagination }> {
  const allProducts: Product[] = []
  let offset = 0
  let lastPagination: ProductPagination = {
    total: 0,
    limit: DEFAULT_PAGE_LIMIT,
    offset: 0,
    has_more: false,
  }

  for (let pageIndex = 0; pageIndex < 20; pageIndex += 1) {
    const { products, pagination } = await fetchProductsPage({
      limit: DEFAULT_PAGE_LIMIT,
      offset,
      product_type: options?.product_type,
      item_group_id: options?.item_group_id,
      q: options?.q,
      signal: options?.signal,
    })

    allProducts.push(...products)
    lastPagination = pagination

    if (!pagination.has_more || products.length === 0) {
      break
    }
    offset += pagination.limit
  }

  return {
    products: allProducts,
    pagination: {
      total: lastPagination.total || allProducts.length,
      limit: lastPagination.limit,
      offset: 0,
      has_more: false,
    },
  }
}
