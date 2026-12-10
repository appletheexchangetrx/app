import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SearchIcon } from '../components/Icons'
import { ProductCard } from '../components/ProductCard'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { useCatalog } from '../state/catalogStore'

export function SearchPage() {
  const { status, groups, error, refresh } = useCatalog()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''
  const [inputValue, setInputValue] = useState(initialQuery)
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = inputValue.trim()
      setDebouncedQuery(trimmed)
      if (trimmed) {
        setSearchParams({ q: trimmed }, { replace: true })
      } else {
        setSearchParams({}, { replace: true })
      }
    }, 180)
    return () => window.clearTimeout(timer)
  }, [inputValue, setSearchParams])

  const results = useMemo(() => {
    const q = debouncedQuery.toLowerCase()
    if (!q) return groups
    return groups.filter((group) => {
      if (group.title.toLowerCase().includes(q)) return true
      if ((group.productType ?? '').toLowerCase().includes(q)) return true
      if ((group.brand ?? '').toLowerCase().includes(q)) return true
      return group.variants.some(
        (v) =>
          (v.color ?? '').toLowerCase().includes(q) ||
          (v.size ?? '').toLowerCase().includes(q) ||
          (v.description ?? '').toLowerCase().includes(q),
      )
    })
  }, [groups, debouncedQuery])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = inputValue.trim()
    setDebouncedQuery(trimmed)
    if (trimmed) {
      setSearchParams({ q: trimmed }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const handleClear = () => {
    setInputValue('')
    setDebouncedQuery('')
    setSearchParams({}, { replace: true })
  }

  const bottomAction = (
    <form className="trx-search-bar" onSubmit={handleSubmit}>
      <div className="trx-search-bar__input">
        <Input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Cari nama produk, warna, kategori..."
          aria-label="Kata kunci pencarian"
          rightSlot={
            inputValue ? (
              <button
                type="button"
                className="trx-clear-btn"
                onClick={handleClear}
                aria-label="Hapus pencarian"
              >
                Reset
              </button>
            ) : undefined
          }
        />
      </div>
      <Button type="submit" size="md" aria-label="Search">
        <SearchIcon size={18} />
      </Button>
    </form>
  )

  return (
    <StandaloneLayout title="Search" bottomAction={bottomAction}>
      <div className="trx-page">
        <div className="trx-search-meta">
          <span className="trx-section-title">
            {debouncedQuery
              ? `Hasil untuk "${debouncedQuery}" (${results.length})`
              : `Semua produk (${results.length})`}
          </span>
          {debouncedQuery ? (
            <button
              type="button"
              className="trx-section__link trx-link-btn"
              onClick={handleClear}
            >
              Hapus filter
            </button>
          ) : null}
        </div>

        {status === 'loading' || status === 'idle' ? (
          <LoadingState label="Menyiapkan data pencarian..." />
        ) : status === 'error' ? (
          <ErrorState
            title="Gagal memuat katalog"
            description={error ?? 'Coba muat ulang halaman.'}
            onAction={() => void refresh()}
          />
        ) : results.length === 0 ? (
          <EmptyState
            title="Tidak ada hasil yang cocok"
            description={`Tidak ditemukan produk untuk kata kunci "${debouncedQuery}".`}
            actionLabel="Reset Pencarian"
            onAction={handleClear}
          />
        ) : (
          <div className="trx-product-grid">
            {results.map((group) => (
              <ProductCard key={group.groupId} group={group} />
            ))}
          </div>
        )}
      </div>
    </StandaloneLayout>
  )
}
