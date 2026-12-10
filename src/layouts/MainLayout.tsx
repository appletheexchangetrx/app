import type { ReactNode } from 'react'
import { BottomNav } from '../components/BottomNav'
import { Header } from '../components/Header'
import { NetworkStatusBanner } from '../components/NetworkStatusBanner'

type MainLayoutProps = {
  title?: string
  cartCount?: number
  children: ReactNode
}

export function MainLayout({
  title = 'TRX App',
  cartCount,
  children,
}: MainLayoutProps) {
  return (
    <div className="trx-app-shell">
      <Header title={title} cartCount={cartCount} />
      <NetworkStatusBanner />
      <main className="trx-layout-content">{children}</main>
      <BottomNav />
    </div>
  )
}
