import { useEffect, useState } from 'react'

type ProductImageProps = {
  src: string | null | undefined
  alt: string
  className?: string
  aspectRatio?: 'square' | 'landscape'
}

export function ProductImage({
  src,
  alt,
  className = '',
  aspectRatio = 'square',
}: ProductImageProps) {
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    setHasError(false)
  }, [src])

  const validSrc =
    typeof src === 'string' &&
    (src.startsWith('https://') || src.startsWith('http://'))
      ? src
      : null

  return (
    <div
      className={`trx-product-img trx-product-img--${aspectRatio} ${className}`.trim()}
    >
      {validSrc && !hasError ? (
        <img
          src={validSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setHasError(true)}
        />
      ) : (
        <div className="trx-product-img__fallback" aria-label={alt}>
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="m21 15-4.5-4.5L7 20" />
          </svg>
          <span>Gambar tidak tersedia</span>
        </div>
      )}
    </div>
  )
}
