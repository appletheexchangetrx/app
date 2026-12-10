import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ProductImage } from '../components/ProductImage'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { createOrder, OrderServiceError } from '../services/orders.service'
import { fetchAllProducts } from '../services/products.service'
import { useAuth } from '../state/authStore'
import { useCatalog } from '../state/catalogStore'
import { useCommerce } from '../state/commerceStore'
import { usePwa } from '../state/pwaStore'
import { calculateCartTotals, resolveCartItems } from '../utils/cartCalculations'
import { formatCurrency } from '../utils/currency'

export function CheckoutPage() {
  const navigate = useNavigate()
  const { status: authStatus, isAuthenticated, token, user, markSessionExpired } =
    useAuth()
  const { status: catalogStatus, error: catalogError, refresh: refreshCatalog, getProductById } =
    useCatalog()
  const { cartEntries, clearCart } = useCommerce()
  const { isOnline } = usePwa()

  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const resolvedItems = useMemo(
    () =>
      resolveCartItems(
        cartEntries,
        (productId) => getProductById(productId)?.variant,
      ),
    [cartEntries, getProductById],
  )

  const totals = useMemo(
    () => calculateCartTotals(resolvedItems),
    [resolvedItems],
  )

  const handlePlaceOrder = async () => {
    if (!token || !isAuthenticated) {
      navigate('/login?redirect=/checkout')
      return
    }
    if (resolvedItems.length === 0) return
    if (!isOnline) {
      setSubmitError('Checkout memerlukan koneksi internet aktif untuk memverifikasi harga produk terbaru.')
      return
    }

    setSubmitting(true)
    setSubmitError(null)
    try {
      // Revalidate product prices and availability from live backend before creating order (Spec §11 & §12)
      const freshCatalog = await fetchAllProducts()
      const freshMap = new Map(
        freshCatalog.products.map((product) => [String(product.id), product]),
      )

      const liveItems = resolveCartItems(
        cartEntries,
        (productId) => freshMap.get(String(productId)),
      )

      if (liveItems.length !== resolvedItems.length) {
        throw new Error(
          'Sebagian produk di keranjang tidak lagi tersedia di katalog.',
        )
      }

      const unavailableItem = liveItems.find((item) => {
        const avail = item.product.availability?.toLowerCase()
        return avail === 'out_of_stock' || avail === 'out of stock'
      })
      if (unavailableItem) {
        throw new Error(
          `Produk "${unavailableItem.product.title}" sedang habis (out of stock).`,
        )
      }

      const liveTotals = calculateCartTotals(liveItems)

      const order = await createOrder(token, {
        items: liveItems.map((item) => ({
          product_id: item.product.id,
          title: item.product.title,
          color: item.product.color,
          size: item.product.size,
          image_link: item.product.image_link,
          price: item.unitPrice,
          quantity: item.quantity,
        })),
        subtotal: liveTotals.subtotal,
        discount: liveTotals.discount,
        shipping_fee: liveTotals.shippingFee,
        total: liveTotals.total,
        currency: liveTotals.currency,
        notes: notes.trim() || null,
      })

      clearCart()
      navigate(`/orders/${order.id}`, { replace: true })
    } catch (err) {
      if (err instanceof OrderServiceError && err.code === 'UNAUTHORIZED') {
        markSessionExpired()
        navigate('/login?redirect=/checkout')
        return
      }
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat pesanan. Silakan coba lagi.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const canPlaceOrder =
    isAuthenticated &&
    catalogStatus === 'success' &&
    resolvedItems.length > 0

  const bottomAction = canPlaceOrder ? (
    <div className="trx-bottom-action__row">
      <div className="trx-cart-total-summary">
        <span className="trx-cart-total-summary__label">Total Pembayaran</span>
        <strong className="trx-cart-total-summary__value">
          {formatCurrency(totals.total, totals.currency)}
        </strong>
      </div>
      <Button
        loading={submitting}
        disabled={!isOnline}
        onClick={() => void handlePlaceOrder()}
      >
        Place Order
      </Button>
    </div>
  ) : undefined

  return (
    <StandaloneLayout
      title="Checkout"
      fallbackPath="/cart"
      bottomAction={bottomAction}
    >
      <div className="trx-page">
        {authStatus === 'checking' || catalogStatus === 'loading' || catalogStatus === 'idle' ? (
          <LoadingState label="Menyiapkan halaman checkout..." />
        ) : catalogStatus === 'error' ? (
          <ErrorState
            title="Gagal memuat data produk"
            description={catalogError ?? 'Silakan muat ulang katalog.'}
            onAction={() => void refreshCatalog()}
          />
        ) : resolvedItems.length === 0 ? (
          <EmptyState
            title="Tidak ada item untuk di-checkout"
            description="Tambahkan produk ke Cart terlebih dahulu sebelum membuat pesanan."
            actionLabel="Jelajahi Shop"
            onAction={() => navigate('/shop')}
          />
        ) : !isAuthenticated ? (
          <Card>
            <h2 className="trx-auth-title">Login Diperlukan</h2>
            <p className="trx-auth-subtitle">
              Silakan masuk ke akun TRX App Anda untuk menyelesaikan pesanan.
            </p>
            <div className="trx-hero-card__actions">
              <Button
                fullWidth
                onClick={() => navigate('/login?redirect=/checkout')}
              >
                Login untuk Checkout
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => navigate('/register?redirect=/checkout')}
              >
                Buat Akun Baru
              </Button>
            </div>
          </Card>
        ) : (
          <>
            {submitError ? (
              <div className="trx-alert trx-alert--error" role="alert">
                {submitError}
              </div>
            ) : null}

            <Card>
              <div className="trx-section__header" style={{ marginBottom: 8 }}>
                <span className="trx-section-title">Akun Pemesan</span>
                <Badge tone="success">Terverifikasi</Badge>
              </div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>
                {user?.full_name || user?.name || 'Pelanggan TRX'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--trx-muted)', marginTop: 2 }}>
                {user?.phone || '-'}
              </div>
            </Card>

            <Card>
              <span className="trx-section-title" style={{ display: 'block', marginBottom: 10 }}>
                Ringkasan Produk ({totals.itemCount} item)
              </span>
              <div className="trx-list-stack">
                {resolvedItems.map((item) => (
                  <div key={item.productId} className="trx-checkout-item">
                    <div className="trx-checkout-item__thumb">
                      <ProductImage
                        src={item.product.image_link}
                        alt={item.product.title}
                        aspectRatio="square"
                      />
                    </div>
                    <div className="trx-checkout-item__info">
                      <div className="trx-checkout-item__title">
                        {item.product.title}
                      </div>
                      <div className="trx-checkout-item__meta">
                        {[item.product.color, item.product.size]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        · Qty {item.quantity}
                      </div>
                    </div>
                    <div className="trx-checkout-item__price">
                      {formatCurrency(item.lineTotal, item.product.currency)}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <Input
                label="Catatan Pesanan (Opsional)"
                placeholder="Tambahkan catatan untuk pesanan Anda..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Card>

            <Card>
              <span className="trx-section-title" style={{ display: 'block', marginBottom: 10 }}>
                Rincian Pembayaran
              </span>
              <div className="trx-summary-row">
                <span>Subtotal</span>
                <span>{formatCurrency(totals.subtotal, totals.currency)}</span>
              </div>
              <div className="trx-summary-row trx-summary-row--total">
                <span>Total Pembayaran</span>
                <strong>{formatCurrency(totals.total, totals.currency)}</strong>
              </div>
            </Card>
          </>
        )}
      </div>
    </StandaloneLayout>
  )
}
