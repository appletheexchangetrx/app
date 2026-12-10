import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ProductImage } from '../components/ProductImage'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { useCatalog } from '../state/catalogStore'
import { useCommerce } from '../state/commerceStore'
import { formatCurrency, getEffectivePrice } from '../utils/currency'
import {
  findMatchingVariant,
  getCategoryLabel,
  getProductGalleryImages,
} from '../utils/productGrouping'

export function ProductPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { status, error, refresh, getProductById } = useCatalog()
  const { addToCart, isWishlisted, toggleWishlist } = useCommerce()

  const match = useMemo(
    () => (id ? getProductById(id) : undefined),
    [id, getProductById],
  )

  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [actionFeedback, setActionFeedback] = useState<{
    text: string
    linkLabel?: string
    linkTo?: string
  } | null>(null)

  const activeVariant = match?.variant
  const group = match?.group
  const wishlisted = activeVariant ? isWishlisted(activeVariant.id) : false

  const galleryImages = useMemo(
    () => (activeVariant ? getProductGalleryImages(activeVariant) : []),
    [activeVariant],
  )

  useEffect(() => {
    setSelectedImageIndex(0)
    setActionFeedback(null)
  }, [activeVariant?.id])

  const handleSelectColor = (color: string) => {
    if (!group || !activeVariant) return
    const next = findMatchingVariant(group.variants, {
      color,
      size: activeVariant.size ?? undefined,
    })
    if (next && String(next.id) !== String(activeVariant.id)) {
      navigate(`/product/${next.id}`, { replace: true })
    }
  }

  const handleSelectSize = (size: string) => {
    if (!group || !activeVariant) return
    const next = findMatchingVariant(group.variants, {
      color: activeVariant.color ?? undefined,
      size,
    })
    if (next && String(next.id) !== String(activeVariant.id)) {
      navigate(`/product/${next.id}`, { replace: true })
    }
  }

  const handleToggleWishlist = () => {
    if (!activeVariant) return
    const added = toggleWishlist(activeVariant.id)
    setActionFeedback(
      added
        ? {
            text: 'Disimpan ke Wishlist.',
            linkLabel: 'Lihat Wishlist',
            linkTo: '/wishlist',
          }
        : { text: 'Dihapus dari Wishlist.' },
    )
  }

  const handleAddToCart = () => {
    if (!activeVariant) return
    addToCart(activeVariant.id, 1)
    const variantDesc = [activeVariant.color, activeVariant.size]
      .filter(Boolean)
      .join(' · ')
    setActionFeedback({
      text: `${activeVariant.title}${variantDesc ? ` (${variantDesc})` : ''} ditambahkan ke Cart.`,
      linkLabel: 'Lihat Cart',
      linkTo: '/cart',
    })
  }

  const handleBuyNow = () => {
    if (!activeVariant) return
    addToCart(activeVariant.id, 1)
    navigate('/checkout')
  }

  const wishlistButton = activeVariant ? (
    <button
      type="button"
      className={`trx-wishlist-toggle ${wishlisted ? 'is-active' : ''}`.trim()}
      onClick={handleToggleWishlist}
      aria-label={wishlisted ? 'Hapus dari Wishlist' : 'Simpan ke Wishlist'}
      aria-pressed={wishlisted}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill={wishlisted ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.9"
        aria-hidden="true"
      >
        <path d="M12 21s-7-4.35-9.33-8.36C.78 9.4 2.4 5.5 6.3 5.05A5.4 5.4 0 0 1 12 7.86a5.4 5.4 0 0 1 5.7-2.81c3.9.45 5.52 4.35 3.63 7.59C19 16.65 12 21 12 21z" />
      </svg>
    </button>
  ) : undefined

  const bottomAction = activeVariant ? (
    <div className="trx-bottom-action__row">
      <Button variant="secondary" fullWidth onClick={handleAddToCart}>
        Add to Cart
      </Button>
      <Button variant="primary" fullWidth onClick={handleBuyNow}>
        Buy Now
      </Button>
    </div>
  ) : undefined

  return (
    <StandaloneLayout
      title={activeVariant?.title ?? 'Detail Produk'}
      rightAction={wishlistButton}
      bottomAction={bottomAction}
      fallbackPath="/shop"
    >
      <div className="trx-page">
        {status === 'loading' || status === 'idle' ? (
          <LoadingState label="Memuat detail produk..." />
        ) : status === 'error' ? (
          <ErrorState
            title="Gagal memuat produk"
            description={error ?? 'Silakan coba muat ulang.'}
            onAction={() => void refresh()}
          />
        ) : !group || !activeVariant ? (
          <EmptyState
            title="Produk tidak ditemukan"
            description="Produk yang Anda cari tidak tersedia di katalog saat ini."
            actionLabel="Kembali ke Shop"
            onAction={() => navigate('/shop')}
          />
        ) : (
          <>
            <Card padded={false} className="trx-gallery-card">
              <ProductImage
                src={galleryImages[selectedImageIndex] ?? activeVariant.image_link}
                alt={`${activeVariant.title} ${activeVariant.color ?? ''}`.trim()}
                aspectRatio="landscape"
              />
              {galleryImages.length > 1 ? (
                <div className="trx-gallery-thumbs">
                  {galleryImages.map((imgUrl, index) => (
                    <button
                      key={imgUrl}
                      type="button"
                      className={`trx-gallery-thumb ${index === selectedImageIndex ? 'is-active' : ''}`.trim()}
                      onClick={() => setSelectedImageIndex(index)}
                      aria-label={`Lihat gambar ${index + 1}`}
                    >
                      <img src={imgUrl} alt="" />
                    </button>
                  ))}
                </div>
              ) : null}
            </Card>

            <Card>
              <div className="trx-product-detail__badges">
                <Badge tone="neutral">
                  {getCategoryLabel(activeVariant.product_type)}
                </Badge>
                <Badge
                  tone={
                    activeVariant.availability === 'in_stock'
                      ? 'success'
                      : 'warning'
                  }
                >
                  {activeVariant.availability === 'in_stock'
                    ? 'Tersedia'
                    : activeVariant.availability ?? 'Stok terbatas'}
                </Badge>
              </div>

              <h2 className="trx-product-detail__title">{activeVariant.title}</h2>

              {(() => {
                const priceInfo = getEffectivePrice(activeVariant)
                return (
                  <div className="trx-product-detail__price-wrap">
                    <span className="trx-product-detail__price">
                      {formatCurrency(priceInfo.current, activeVariant.currency)}
                    </span>
                    {priceInfo.isOnSale && priceInfo.original !== null ? (
                      <span className="trx-product-card__original">
                        {formatCurrency(priceInfo.original, activeVariant.currency)}
                      </span>
                    ) : null}
                  </div>
                )
              })()}

              {actionFeedback ? (
                <div className="trx-feedback-banner" role="status">
                  {actionFeedback.text}{' '}
                  {actionFeedback.linkTo && actionFeedback.linkLabel ? (
                    <Link
                      to={actionFeedback.linkTo}
                      style={{ fontWeight: 700, textDecoration: 'underline' }}
                    >
                      {actionFeedback.linkLabel}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </Card>

            {group.colors.length > 0 ? (
              <Card>
                <div className="trx-variant-header">
                  <span className="trx-section-title">Warna</span>
                  <span className="trx-variant-selected">
                    {activeVariant.color ?? '-'}
                  </span>
                </div>
                <div className="trx-chip-row trx-chip-row--wrap">
                  {group.colors.map((color) => {
                    const isActive = activeVariant.color === color
                    return (
                      <button
                        key={color}
                        type="button"
                        className={`trx-chip ${isActive ? 'is-active' : ''}`.trim()}
                        onClick={() => handleSelectColor(color)}
                        aria-pressed={isActive}
                      >
                        {color}
                      </button>
                    )
                  })}
                </div>
              </Card>
            ) : null}

            {group.sizes.length > 0 ? (
              <Card>
                <div className="trx-variant-header">
                  <span className="trx-section-title">Ukuran / Kapasitas</span>
                  <span className="trx-variant-selected">
                    {activeVariant.size ?? '-'}
                  </span>
                </div>
                <div className="trx-chip-row trx-chip-row--wrap">
                  {group.sizes.map((size) => {
                    const isActive = activeVariant.size === size
                    return (
                      <button
                        key={size}
                        type="button"
                        className={`trx-chip ${isActive ? 'is-active' : ''}`.trim()}
                        onClick={() => handleSelectSize(size)}
                        aria-pressed={isActive}
                      >
                        {size}
                      </button>
                    )
                  })}
                </div>
              </Card>
            ) : null}

            <Card>
              <span className="trx-section-title" style={{ display: 'block', marginBottom: 8 }}>
                Deskripsi Produk
              </span>
              <p className="trx-product-detail__desc">
                {activeVariant.description || 'Deskripsi produk belum tersedia.'}
              </p>
            </Card>
          </>
        )}
      </div>
    </StandaloneLayout>
  )
}
