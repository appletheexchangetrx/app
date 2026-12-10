import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ProductImage } from '../components/ProductImage'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { useCatalog } from '../state/catalogStore'
import { useCommerce } from '../state/commerceStore'
import { formatCurrency, getEffectivePrice } from '../utils/currency'

export function WishlistPage() {
  const navigate = useNavigate()
  const { status, error, refresh, getProductById } = useCatalog()
  const { wishlistIds, removeFromWishlist, addToCart } = useCommerce()
  const [feedback, setFeedback] = useState<string | null>(null)

  const items = useMemo(() => {
    return wishlistIds
      .map((id) => getProductById(id)?.variant)
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
  }, [wishlistIds, getProductById])

  const handleAdd = (productId: string | number, title: string) => {
    addToCart(productId, 1)
    setFeedback(`${title} ditambahkan ke Cart.`)
  }

  return (
    <StandaloneLayout
      title="Wishlist"
      rightAction={
        <Link to="/cart" className="trx-section__link">
          Cart
        </Link>
      }
    >
      <div className="trx-page">
        {feedback ? (
          <div className="trx-feedback-banner" role="status">
            {feedback}{' '}
            <Link to="/cart" style={{ fontWeight: 700, textDecoration: 'underline' }}>
              Lihat Cart
            </Link>
          </div>
        ) : null}

        {status === 'loading' || status === 'idle' ? (
          <LoadingState label="Memuat daftar Wishlist..." />
        ) : status === 'error' ? (
          <ErrorState
            title="Gagal memuat katalog"
            description={error ?? 'Tidak dapat memuat produk Wishlist.'}
            onAction={() => void refresh()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Wishlist masih kosong"
            description="Simpan produk Apple favorit Anda untuk dilihat atau dibeli nanti."
            actionLabel="Jelajahi Shop"
            onAction={() => navigate('/shop')}
          />
        ) : (
          <div className="trx-list-stack">
            {items.map((product) => {
              const priceInfo = getEffectivePrice(product)
              return (
                <Card key={String(product.id)} className="trx-line-card">
                  <Link
                    to={`/product/${product.id}`}
                    className="trx-line-card__media"
                  >
                    <ProductImage
                      src={product.image_link}
                      alt={product.title}
                      aspectRatio="square"
                    />
                  </Link>
                  <div className="trx-line-card__body">
                    <Link
                      to={`/product/${product.id}`}
                      className="trx-line-card__title"
                    >
                      {product.title}
                    </Link>
                    <div className="trx-line-card__variant">
                      {[product.color, product.size].filter(Boolean).join(' · ') || 'Varian standar'}
                    </div>
                    <div className="trx-line-card__price">
                      {formatCurrency(priceInfo.current, product.currency)}
                    </div>
                    <div className="trx-line-card__actions">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleAdd(product.id, product.title)}
                      >
                        Add to Cart
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeFromWishlist(product.id)}
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </StandaloneLayout>
  )
}
