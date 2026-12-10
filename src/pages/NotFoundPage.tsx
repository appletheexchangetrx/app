import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <StandaloneLayout
      title="Halaman Tidak Ditemukan"
      bottomAction={
        <Button fullWidth onClick={() => navigate('/')}>
          Back to Home
        </Button>
      }
    >
      <div className="trx-page" style={{ justifyContent: 'center' }}>
        <EmptyState
          title="404 — Halaman Tidak Ditemukan"
          description="Rute yang Anda buka tidak tersedia di TRX App."
        />
      </div>
    </StandaloneLayout>
  )
}
