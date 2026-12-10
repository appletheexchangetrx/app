import type { ReactNode } from 'react'
import { BottomAction } from '../components/BottomAction'
import { HeaderStandalone } from '../components/HeaderStandalone'
import { NetworkStatusBanner } from '../components/NetworkStatusBanner'

type StandaloneLayoutProps = {
  title: string
  rightAction?: ReactNode
  fallbackPath?: string
  onBack?: () => void
  bottomAction?: ReactNode
  children: ReactNode
}

export function StandaloneLayout({
  title,
  rightAction,
  fallbackPath,
  onBack,
  bottomAction,
  children,
}: StandaloneLayoutProps) {
  return (
    <div className="trx-app-shell">
      <HeaderStandalone
        title={title}
        rightAction={rightAction}
        fallbackPath={fallbackPath}
        onBack={onBack}
      />
      <NetworkStatusBanner />
      <main className="trx-layout-content">{children}</main>
      {bottomAction ? <BottomAction>{bottomAction}</BottomAction> : null}
    </div>
  )
}
