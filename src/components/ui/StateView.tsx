import type { ReactNode } from 'react'
import { Button } from './Button'

type StateViewProps = {
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  icon?: ReactNode
}

export function LoadingState({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div className="trx-state" role="status" aria-live="polite">
      <span className="trx-spinner trx-spinner--lg" aria-hidden="true" />
      <p className="trx-state__desc">{label}</p>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: StateViewProps) {
  return (
    <div className="trx-state">
      {icon ? <div className="trx-state__icon">{icon}</div> : null}
      <h2 className="trx-state__title">{title}</h2>
      {description ? <p className="trx-state__desc">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant="secondary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function ErrorState({
  title = 'Terjadi kesalahan',
  description = 'Gagal memuat data. Silakan coba lagi.',
  actionLabel = 'Coba Lagi',
  onAction,
}: Partial<StateViewProps>) {
  return (
    <div className="trx-state trx-state--error" role="alert">
      <h2 className="trx-state__title">{title}</h2>
      {description ? <p className="trx-state__desc">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function OfflineBanner({
  message = 'Anda sedang offline. Beberapa fitur memerlukan koneksi internet.',
}: {
  message?: string
}) {
  return (
    <div className="trx-offline-banner" role="status">
      <span className="trx-offline-banner__dot" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
