import { Link } from 'react-router-dom'
import { useCommerce } from '../state/commerceStore'
import { CartIcon, UserIcon } from './Icons'

type HeaderProps = {
  title?: string
  cartCount?: number
}

export function Header({ title = 'TRX App', cartCount }: HeaderProps) {
  const { totalCartCount } = useCommerce()
  const resolvedCount = cartCount ?? totalCartCount

  return (
    <header className="trx-header">
      <Link to="/" className="trx-header__brand">
        <span className="trx-header__title">{title}</span>
        <span className="trx-header__subtitle">The Exchange TRX</span>
      </Link>

      <div className="trx-header__actions">
        <Link
          to="/cart"
          className="trx-icon-btn"
          aria-label="Cart"
          title="Cart"
        >
          <CartIcon />
          {resolvedCount > 0 ? (
            <span className="trx-icon-btn__badge">
              {resolvedCount > 99 ? '99+' : resolvedCount}
            </span>
          ) : null}
        </Link>

        <Link
          to="/profile"
          className="trx-icon-btn"
          aria-label="Profile"
          title="Profile"
        >
          <UserIcon />
        </Link>
      </div>
    </header>
  )
}
