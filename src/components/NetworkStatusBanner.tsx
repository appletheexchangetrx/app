import { usePwa } from '../state/pwaStore'
import { OfflineBanner } from './ui/StateView'

export function NetworkStatusBanner() {
  const { isOnline } = usePwa()

  if (isOnline) return null

  return (
    <div className="trx-global-offline-wrap">
      <OfflineBanner message="Anda sedang offline. Halaman dan katalog tersimpan tetap dapat dibuka; login, checkout, dan livechat memerlukan internet." />
    </div>
  )
}
