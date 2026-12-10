import { Link } from 'react-router-dom'
import { SearchIcon } from '../components/Icons'
import { ProductCard } from '../components/ProductCard'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { MainLayout } from '../layouts/MainLayout'
import { useCatalog } from '../state/catalogStore'
import { getCategoryLabel } from '../utils/productGrouping'

export function HomePage() {
  const { status, groups, categories, error, refresh } = useCatalog()
  const featuredGroups = groups.slice(0, 6)

  return (
    <MainLayout>
      <div className="trx-page">
        <Link to="/search" className="trx-search-trigger" aria-label="Cari produk">
          <SearchIcon size={18} />
          <span>Cari iPhone, Mac, iPad, Apple Watch...</span>
        </Link>

        <Card className="trx-hero-card">
          <div className="trx-hero-card__content">
            <Badge tone="primary">Apple The Exchange TRX</Badge>
            <h1 className="trx-hero-card__title">
              Teknologi Apple resmi dalam satu genggaman.
            </h1>
            <p className="trx-hero-card__subtitle">
              Jelajahi koleksi Mac, iPad, iPhone, Apple Watch, dan audio resmi dari katalog toko.
            </p>
            <div className="trx-hero-card__actions">
              <Link to="/shop" className="trx-btn trx-btn--primary trx-btn--sm">
                Jelajahi Shop
              </Link>
              <Link to="/search" className="trx-btn trx-btn--secondary trx-btn--sm">
                Cari Produk
              </Link>
            </div>
          </div>
        </Card>

        {categories.length > 0 ? (
          <section className="trx-section">
            <div className="trx-section__header">
              <h2 className="trx-section-title">Kategori</h2>
              <Link to="/shop" className="trx-section__link">
                Semua
              </Link>
            </div>
            <div className="trx-chip-row">
              {categories.map((category) => (
                <Link
                  key={category}
                  to={`/shop?category=${encodeURIComponent(category)}`}
                  className="trx-chip"
                >
                  {getCategoryLabel(category)}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className="trx-section">
          <div className="trx-section__header">
            <h2 className="trx-section-title">Produk Pilihan</h2>
            <Link to="/shop" className="trx-section__link">
              Lihat semua ({groups.length})
            </Link>
          </div>

          {status === 'loading' || status === 'idle' ? (
            <LoadingState label="Memuat produk dari katalog..." />
          ) : status === 'error' ? (
            <ErrorState
              title="Gagal memuat produk"
              description={error ?? 'Tidak dapat terhubung ke katalog.'}
              onAction={() => void refresh()}
            />
          ) : status === 'empty' || featuredGroups.length === 0 ? (
            <EmptyState
              title="Katalog belum tersedia"
              description="Belum ada produk yang dapat ditampilkan saat ini."
              actionLabel="Muat Ulang"
              onAction={() => void refresh()}
            />
          ) : (
            <div className="trx-product-grid">
              {featuredGroups.map((group) => (
                <ProductCard key={group.groupId} group={group} />
              ))}
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  )
}
