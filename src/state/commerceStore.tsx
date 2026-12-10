import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { CartStorageItem } from '../utils/cartCalculations'

const CART_STORAGE_KEY = 'trx_cart_v1'
const WISHLIST_STORAGE_KEY = 'trx_wishlist_v1'

function readStoredCart(): CartStorageItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is { productId: string | number; quantity: number } => {
        if (!item || typeof item !== 'object') return false
        const rec = item as Record<string, unknown>
        return (
          (typeof rec.productId === 'string' || typeof rec.productId === 'number') &&
          typeof rec.quantity === 'number' &&
          Number.isFinite(rec.quantity) &&
          rec.quantity >= 1
        )
      })
      .map((item) => ({
        productId: String(item.productId),
        quantity: Math.floor(item.quantity),
      }))
  } catch {
    return []
  }
}

function readStoredWishlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return Array.from(
      new Set(
        parsed
          .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number')
          .map((id) => String(id)),
      ),
    )
  } catch {
    return []
  }
}

type CommerceContextValue = {
  cartEntries: CartStorageItem[]
  wishlistIds: string[]
  totalCartCount: number
  addToCart: (productId: string | number, quantity?: number) => void
  updateCartQuantity: (productId: string | number, quantity: number) => void
  removeFromCart: (productId: string | number) => void
  clearCart: () => void
  isWishlisted: (productId: string | number) => boolean
  toggleWishlist: (productId: string | number) => boolean
  removeFromWishlist: (productId: string | number) => void
}

const CommerceContext = createContext<CommerceContextValue | null>(null)

export function CommerceProvider({ children }: { children: ReactNode }) {
  const [cartEntries, setCartEntries] = useState<CartStorageItem[]>(() =>
    readStoredCart(),
  )
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStoredWishlist(),
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartEntries))
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [cartEntries])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        WISHLIST_STORAGE_KEY,
        JSON.stringify(wishlistIds),
      )
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [wishlistIds])

  const addToCart = useCallback(
    (productId: string | number, quantity = 1) => {
      const targetId = String(productId)
      const safeDelta = Math.max(1, Math.floor(quantity))

      setCartEntries((prev) => {
        const existingIndex = prev.findIndex((item) => item.productId === targetId)
        if (existingIndex === -1) {
          return [...prev, { productId: targetId, quantity: safeDelta }]
        }
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + safeDelta }
            : item,
        )
      })
    },
    [],
  )

  const updateCartQuantity = useCallback(
    (productId: string | number, quantity: number) => {
      const targetId = String(productId)
      const nextQty = Math.floor(quantity)
      setCartEntries((prev) => {
        if (nextQty <= 0) {
          return prev.filter((item) => item.productId !== targetId)
        }
        return prev.map((item) =>
          item.productId === targetId ? { ...item, quantity: nextQty } : item,
        )
      })
    },
    [],
  )

  const removeFromCart = useCallback((productId: string | number) => {
    const targetId = String(productId)
    setCartEntries((prev) => prev.filter((item) => item.productId !== targetId))
  }, [])

  const clearCart = useCallback(() => {
    setCartEntries([])
  }, [])

  const isWishlisted = useCallback(
    (productId: string | number) => wishlistIds.includes(String(productId)),
    [wishlistIds],
  )

  const toggleWishlist = useCallback(
    (productId: string | number) => {
      const targetId = String(productId)
      let added = false
      setWishlistIds((prev) => {
        if (prev.includes(targetId)) {
          added = false
          return prev.filter((id) => id !== targetId)
        }
        added = true
        return [targetId, ...prev]
      })
      return added
    },
    [],
  )

  const removeFromWishlist = useCallback((productId: string | number) => {
    const targetId = String(productId)
    setWishlistIds((prev) => prev.filter((id) => id !== targetId))
  }, [])

  const totalCartCount = useMemo(
    () => cartEntries.reduce((sum, item) => sum + item.quantity, 0),
    [cartEntries],
  )

  const value = useMemo<CommerceContextValue>(
    () => ({
      cartEntries,
      wishlistIds,
      totalCartCount,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      isWishlisted,
      toggleWishlist,
      removeFromWishlist,
    }),
    [
      cartEntries,
      wishlistIds,
      totalCartCount,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      isWishlisted,
      toggleWishlist,
      removeFromWishlist,
    ],
  )

  return (
    <CommerceContext.Provider value={value}>{children}</CommerceContext.Provider>
  )
}

export function useCommerce(): CommerceContextValue {
  const ctx = useContext(CommerceContext)
  if (!ctx) {
    throw new Error('useCommerce must be used inside CommerceProvider')
  }
  return ctx
}
