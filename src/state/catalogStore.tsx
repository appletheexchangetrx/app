import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  fetchAllProducts,
  ProductServiceError,
} from '../services/products.service'
import type {
  Product,
  ProductGroup,
  ProductPagination,
} from '../types/product'
import {
  findProductAndGroupById,
  groupProductsByItemGroup,
} from '../utils/productGrouping'

export type CatalogStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error'

type CatalogContextValue = {
  status: CatalogStatus
  products: Product[]
  groups: ProductGroup[]
  categories: string[]
  pagination: ProductPagination | null
  error: string | null
  refresh: () => Promise<void>
  getProductById: (
    id: string | number,
  ) => { group: ProductGroup; variant: Product } | undefined
}

const CatalogContext = createContext<CatalogContextValue | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<CatalogStatus>('idle')
  const [products, setProducts] = useState<Product[]>([])
  const [pagination, setPagination] = useState<ProductPagination | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadCatalog = useCallback(async (signal?: AbortSignal) => {
    setStatus('loading')
    setError(null)

    try {
      const result = await fetchAllProducts({ signal })
      setProducts(result.products)
      setPagination(result.pagination)
      setStatus(result.products.length > 0 ? 'success' : 'empty')
    } catch (err) {
      if (err instanceof ProductServiceError && err.code === 'ABORTED') {
        return
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal memuat katalog produk.'
      setError(message)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadCatalog(controller.signal)
    return () => controller.abort()
  }, [loadCatalog])

  const refresh = useCallback(async () => {
    await loadCatalog()
  }, [loadCatalog])

  const groups = useMemo(() => groupProductsByItemGroup(products), [products])

  const categories = useMemo(() => {
    const seen = new Set<string>()
    for (const group of groups) {
      if (group.productType) {
        seen.add(group.productType)
      }
    }
    return Array.from(seen)
  }, [groups])

  const getProductById = useCallback(
    (id: string | number) => findProductAndGroupById(groups, id),
    [groups],
  )

  const value = useMemo<CatalogContextValue>(
    () => ({
      status,
      products,
      groups,
      categories,
      pagination,
      error,
      refresh,
      getProductById,
    }),
    [status, products, groups, categories, pagination, error, refresh, getProductById],
  )

  return (
    <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
  )
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext)
  if (!ctx) {
    throw new Error('useCatalog must be used inside CatalogProvider')
  }
  return ctx
}
