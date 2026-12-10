import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SearchIcon } from '../components/Icons'
import { ProductCard } from '../components/ProductCard'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { MainLayout } from '../layouts/MainLayout'
import { useCatalog } from '../state/catalogStore'
import { getCategoryLabel } from '../utils/productGrouping'

export function ShopPage() {
  const { status, groups, categories, error, refresh } = useCatalog()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? 'all'

  const filteredGroups = useMemo(() => {
    if (activeCategory === 'all') return groups
    return groups.filter(
      (g) => (g.productType ?? '').toLowerCase() === activeCategory.toLowerCase(),
    )
  }, [groups, activeCategory])

  const handleSelectCategory = (category: string) => {
    if (category === 'all') {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ category }, { replace: true })
    }
  }

  return (
    <MainLayout>
      <div className="trx-page">
        <div className="trx-shop-topbar">
          <div>
            <h1 className="trx-page-title">Shop</h1>
            <p className="trx-page-subtitle">
              {status === 'success'
                ? `${filteredGroups.length} model tersedia`
                : 'Katalog produk resmi'}
            </p>
          </div>
          <Link to="/search" className="trx-icon-btn" aria-label="Search products">
            <SearchIcon />
          </Link>
        </div>

        <div className="trx-chip-row" role="tablist" aria-label="Kategori produk">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            className={`trx-chip ${activeCategory === 'all' ? 'is-active' : ''}`.trim()}
            onClick={() => handleSelectCategory('all')}
          >
            Semua ({groups.length})
          </button>
          {categories.map((category) => {
            const isSelected =
              activeCategory.toLowerCase() === category.toLowerCase()
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`trx-chip ${isSelected ? 'is-active' : ''}`.trim()}
                onClick={() => handleSelectCategory(category)}
              >
                {getCategoryLabel(category)}
              </button>
            )
          })}
        </div>

        {status === 'loading' || status === 'idle' ? (
          <LoadingState label="Memuat katalog Shop..." />
        ) : status === 'error' ? (
          <ErrorState
            title="Gagal memuat katalog"
            description={error ?? 'Terjadi kesalahan saat mengambil data produk.'}
            onAction={() => void refresh()}
          />
        ) : filteredGroups.length === 0 ? (
          <EmptyState
            title="Produk tidak ditemukan"
            description="Tidak ada produk pada kategori yang dipilih."
            actionLabel="Lihat Semua"
            onAction={() => handleSelectCategory('all')}
          />
        ) : (
          <div className="trx-product-grid">
            {filteredGroups.map((group) => (
              <ProductCard key={group.groupId} group={group} />
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  )
}
