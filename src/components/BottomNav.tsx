import { NavLink } from 'react-router-dom'
import { ChatIcon, HomeIcon, ShopIcon } from './Icons'

const NAV_ITEMS = [
  { label: 'Home', path: '/', icon: HomeIcon, end: true },
  { label: 'Shop', path: '/shop', icon: ShopIcon, end: false },
  { label: 'Livechat', path: '/livechat', icon: ChatIcon, end: false },
] as const

export function BottomNav() {
  return (
    <nav className="trx-bottom-nav" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              `trx-bottom-nav__item ${isActive ? 'is-active' : ''}`.trim()
            }
          >
            <Icon size={21} />
            <span className="trx-bottom-nav__label">{item.label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}
