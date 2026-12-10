import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ProductImage } from '../components/ProductImage'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { useCatalog } from '../state/catalogStore'
import { useCommerce } from '../state/commerceStore'
import { calculateCartTotals, resolveCartItems } from '../utils/cartCalculations'
import { formatCurrency } from '../utils/currency'

export function CartPage() {
  const navigate = useNavigate()
  const { status, error, refresh, getProductById } = useCatalog()
  const { cartEntries, updateCartQuantity, removeFromCart, clearCart } =
    useCommerce()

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

  const bottomAction =
    resolvedItems.length > 0 ? (
      <div className="trx-bottom-action__row">
        <div className="trx-cart-total-summary">
          <span className="trx-cart-total-summary__label">
            Total Belanja ({totals.itemCount} item)
          </span>
          <strong className="trx-cart-total-summary__value">
            {formatCurrency(totals.total, totals.currency)}
          </strong>
        </div>
        <Button onClick={() => navigate('/checkout')}>Checkout</Button>
      </div>
    ) : undefined

  const rightAction =
    resolvedItems.length > 0 ? (
      <button
        type="button"
        className="trx-section__link trx-link-btn"
        onClick={clearCart}
      >
        Kosongkan
      </button>
    ) : (
      <Link to="/wishlist" className="trx-section__link">
        Wishlist
      </Link>
    )

  return (
    <StandaloneLayout
      title="Cart"
      rightAction={rightAction}
      bottomAction={bottomAction}
    >
      <div className="trx-page">
        {status === 'loading' || status === 'idle' ? (
          <LoadingState label="Menghitung keranjang belanja..." />
        ) : status === 'error' ? (
          <ErrorState
            title="Gagal memuat katalog Cart"
            description={error ?? 'Tidak dapat memverifikasi harga produk.'}
            onAction={() => void refresh()}
          />
        ) : resolvedItems.length === 0 ? (
          <EmptyState
            title="Keranjang belanja kosong"
            description="Tambahkan produk pilihan Anda dari Shop untuk melanjutkan ke Checkout."
            actionLabel="Mulai Belanja"
            onAction={() => navigate('/shop')}
          />
        ) : (
          <>
            <div className="trx-list-stack">
              {resolvedItems.map((item) => (
                <Card key={item.productId} className="trx-line-card">
                  <Link
                    to={`/product/${item.productId}`}
                    className="trx-line-card__media"
                  >
                    <ProductImage
                      src={item.product.image_link}
                      alt={item.product.title}
                      aspectRatio="square"
                    />
                  </Link>

                  <div className="trx-line-card__body">
                    <Link
                      to={`/product/${item.productId}`}
                      className="trx-line-card__title"
                    >
                      {item.product.title}
                    </Link>
                    <div className="trx-line-card__variant">
                      {[item.product.color, item.product.size]
                        .filter(Boolean)
                        .join(' · ') || 'Varian standar'}
                    </div>
                    <div className="trx-line-card__price">
                      {formatCurrency(item.lineTotal, item.product.currency)}
                      <span className="trx-line-card__unit">
                        ({formatCurrency(item.unitPrice, item.product.currency)} / unit)
                      </span>
                    </div>

                    <div className="trx-line-card__actions">
                      <div className="trx-qty-stepper" aria-label="Ubah jumlah">
                        <button
                          type="button"
                          className="trx-qty-stepper__btn"
                          onClick={() =>
                            updateCartQuantity(item.productId, item.quantity - 1)
                          }
                          aria-label="Kurangi jumlah"
                        >
                          −
                        </button>
                        <span className="trx-qty-stepper__value">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          className="trx-qty-stepper__btn"
                          onClick={() =>
                            updateCartQuantity(item.productId, item.quantity + 1)
                          }
                          aria-label="Tambah jumlah"
                        >
                          +
                        </button>
                      </div>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeFromCart(item.productId)}
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <Card>
              <span className="trx-section-title" style={{ display: 'block', marginBottom: 10 }}>
                Ringkasan Belanja
              </span>
              <div className="trx-summary-row">
                <span>Subtotal ({totals.itemCount} item)</span>
                <span>{formatCurrency(totals.subtotal, totals.currency)}</span>
              </div>
              <div className="trx-summary-row trx-summary-row--total">
                <span>Total</span>
                <strong>{formatCurrency(totals.total, totals.currency)}</strong>
              </div>
            </Card>
          </>
        )}
      </div>
    </StandaloneLayout>
  )
}
