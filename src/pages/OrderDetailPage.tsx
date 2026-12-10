import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge, type BadgeTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { fetchOrders, OrderServiceError } from '../services/orders.service'
import { useAuth } from '../state/authStore'
import type { OrderRecord } from '../types/order'
import { formatCurrency } from '../utils/currency'

function getStatusTone(status: string): BadgeTone {
  const normalized = status.toLowerCase()
  if (normalized === 'completed' || normalized === 'delivered' || normalized === 'paid') {
    return 'success'
  }
  if (normalized === 'cancelled' || normalized === 'failed') {
    return 'danger'
  }
  if (normalized === 'pending' || normalized === 'unpaid') {
    return 'warning'
  }
  return 'primary'
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { status: authStatus, isAuthenticated, token, markSessionExpired } =
    useAuth()

  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const data = await fetchOrders(token)
      setOrders(data)
    } catch (err) {
      if (err instanceof OrderServiceError && err.code === 'UNAUTHORIZED') {
        markSessionExpired()
        return
      }
      setError(
        err instanceof Error ? err.message : 'Gagal memuat detail pesanan.',
      )
    } finally {
      setLoading(false)
    }
  }, [token, markSessionExpired])

  useEffect(() => {
    if (isAuthenticated && token) {
      void loadOrders()
    }
  }, [isAuthenticated, token, loadOrders])

  const order = useMemo(
    () => orders.find((o) => o.id === id),
    [orders, id],
  )

  const bottomAction = order ? (
    <div className="trx-bottom-action__row">
      <div className="trx-cart-total-summary">
        <span className="trx-cart-total-summary__label">Status Pesanan</span>
        <strong className="trx-cart-total-summary__value" style={{ fontSize: 15 }}>
          {order.status} · {order.payment_status}
        </strong>
      </div>
      <Button size="sm" onClick={() => navigate('/livechat')}>
        Hubungi Livechat
      </Button>
    </div>
  ) : undefined

  return (
    <StandaloneLayout
      title={order?.order_number || 'Detail Pesanan'}
      fallbackPath="/orders"
      rightAction={
        order ? (
          <button
            type="button"
            className="trx-section__link trx-link-btn"
            onClick={() => void loadOrders()}
          >
            Refresh
          </button>
        ) : undefined
      }
      bottomAction={bottomAction}
    >
      <div className="trx-page">
        {authStatus === 'checking' || loading ? (
          <LoadingState label="Memuat detail pesanan..." />
        ) : !isAuthenticated ? (
          <EmptyState
            title="Login diperlukan"
            description="Masuk ke akun Anda untuk melihat detail pesanan."
            actionLabel="Login"
            onAction={() => navigate(`/login?redirect=/orders/${id ?? ''}`)}
          />
        ) : error ? (
          <ErrorState
            title="Gagal memuat pesanan"
            description={error}
            onAction={() => void loadOrders()}
          />
        ) : !order ? (
          <EmptyState
            title="Pesanan tidak ditemukan"
            description="Pesanan tidak ditemukan di akun Anda."
            actionLabel="Kembali ke Orders"
            onAction={() => navigate('/orders')}
          />
        ) : (
          <>
            <Card>
              <div className="trx-order-card__top">
                <span className="trx-section-title">Status Pesanan</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Badge tone={getStatusTone(order.status)}>
                    {order.status}
                  </Badge>
                  <Badge tone={getStatusTone(order.payment_status)}>
                    {order.payment_status}
                  </Badge>
                </div>
              </div>
              <div style={{ marginTop: 10, fontSize: 13, color: 'var(--trx-text-secondary)' }}>
                <div>ID: <code>{order.id}</code></div>
                <div style={{ marginTop: 4 }}>Dibuat: {formatDate(order.created_at)}</div>
              </div>
            </Card>

            <Card>
              <span className="trx-section-title" style={{ display: 'block', marginBottom: 10 }}>
                Daftar Item ({order.items.length})
              </span>
              <div className="trx-list-stack">
                {order.items.map((item, idx) => (
                  <div key={`${String(item.product_id)}-${idx}`} className="trx-summary-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: 'var(--trx-text)' }}>
                        {item.title || `Produk #${String(item.product_id)}`}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--trx-muted)' }}>
                        {[item.color, item.size].filter(Boolean).join(' · ') || 'Varian'}{' '}
                        · Qty {item.quantity ?? 1}
                      </div>
                    </div>
                    <strong style={{ flexShrink: 0 }}>
                      {formatCurrency(
                        (Number(item.price) || 0) * (Number(item.quantity) || 1),
                        order.currency,
                      )}
                    </strong>
                  </div>
                ))}
              </div>
            </Card>

            {order.notes ? (
              <Card>
                <span className="trx-section-title" style={{ display: 'block', marginBottom: 6 }}>
                  Catatan
                </span>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--trx-text-secondary)' }}>
                  {order.notes}
                </p>
              </Card>
            ) : null}

            {order.shipping_address && Object.keys(order.shipping_address).length > 0 ? (
              <Card>
                <span className="trx-section-title" style={{ display: 'block', marginBottom: 6 }}>
                  Alamat Pengiriman
                </span>
                <div style={{ fontSize: 13, color: 'var(--trx-text-secondary)', lineHeight: 1.5 }}>
                  {Object.entries(order.shipping_address)
                    .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
                    .map(([key, val]) => (
                      <div key={key}>
                        <strong style={{ textTransform: 'capitalize' }}>{key.replace(/_/g, ' ')}:</strong>{' '}
                        {typeof val === 'string' || typeof val === 'number'
                          ? String(val)
                          : JSON.stringify(val)}
                      </div>
                    ))}
                </div>
              </Card>
            ) : null}

            {Array.isArray(order.tracking) && order.tracking.length > 0 ? (
              <Card>
                <span className="trx-section-title" style={{ display: 'block', marginBottom: 6 }}>
                  Informasi Pelacakan
                </span>
                <div className="trx-list-stack" style={{ fontSize: 13, color: 'var(--trx-text-secondary)' }}>
                  {order.tracking.map((entry, idx) => (
                    <div key={idx}>
                      {typeof entry === 'string'
                        ? entry
                        : JSON.stringify(entry)}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            <Card>
              <span className="trx-section-title" style={{ display: 'block', marginBottom: 10 }}>
                Ringkasan Pembayaran
              </span>
              <div className="trx-summary-row">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal, order.currency)}</span>
              </div>
              {order.discount > 0 ? (
                <div className="trx-summary-row">
                  <span>Diskon</span>
                  <span>−{formatCurrency(order.discount, order.currency)}</span>
                </div>
              ) : null}
              {order.shipping_fee > 0 ? (
                <div className="trx-summary-row">
                  <span>Ongkos Kirim</span>
                  <span>{formatCurrency(order.shipping_fee, order.currency)}</span>
                </div>
              ) : null}
              <div className="trx-summary-row trx-summary-row--total">
                <span>Total</span>
                <strong>{formatCurrency(order.total, order.currency)}</strong>
              </div>
            </Card>
          </>
        )}
      </div>
    </StandaloneLayout>
  )
}
