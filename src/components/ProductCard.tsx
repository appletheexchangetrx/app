import { Link } from 'react-router-dom'
import type { ProductGroup } from '../types/product'
import { formatCurrency, getEffectivePrice } from '../utils/currency'
import { getCategoryLabel } from '../utils/productGrouping'
import { ProductImage } from './ProductImage'

type ProductCardProps = {
  group: ProductGroup
}

export function ProductCard({ group }: ProductCardProps) {
  const variant = group.primaryVariant
  const priceInfo = getEffectivePrice(variant)
  const hasRange = group.minPrice !== group.maxPrice

  return (
    <Link to={`/product/${variant.id}`} className="trx-product-card">
      <ProductImage
        src={variant.image_link}
        alt={group.title}
        aspectRatio="square"
      />
      <div className="trx-product-card__body">
        <span className="trx-product-card__category">
          {getCategoryLabel(group.productType)}
        </span>
        <h3 className="trx-product-card__title">{group.title}</h3>
        <div className="trx-product-card__meta">
          {group.colors.length > 1 ? (
            <span className="trx-product-card__variants">
              {group.colors.length} warna
            </span>
          ) : variant.color ? (
            <span className="trx-product-card__variants">{variant.color}</span>
          ) : null}
        </div>
        <div className="trx-product-card__price-row">
          <span className="trx-product-card__price">
            {hasRange
              ? `Dari ${formatCurrency(group.minPrice, group.currency)}`
              : formatCurrency(priceInfo.current, group.currency)}
          </span>
          {priceInfo.isOnSale && priceInfo.original !== null ? (
            <span className="trx-product-card__original">
              {formatCurrency(priceInfo.original, group.currency)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}
