import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, type BadgeTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { fetchOrders, OrderServiceError } from '../services/orders.service'
import { useAuth } from '../state/authStore'
import type { OrderRecord } from '../types/order'
import { formatCurrency } from '../utils/currency'

function getOrderStatusTone(status: string): BadgeTone {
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

function formatOrderDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function OrderPage() {
  const navigate = useNavigate()
  const { status: authStatus, isAuthenticated, token, markSessionExpired } =
    useAuth()

  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState('all')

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
        err instanceof Error ? err.message : 'Gagal memuat daftar pesanan.',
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

  const availableStatuses = useMemo(() => {
    const set = new Set<string>()
    for (const order of orders) {
      if (order.status) set.add(order.status)
    }
    return Array.from(set)
  }, [orders])

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders
    return orders.filter(
      (o) => o.status.toLowerCase() === statusFilter.toLowerCase(),
    )
  }, [orders, statusFilter])

  const bottomAction =
    isAuthenticated && orders.length > 0 ? (
      <div className="trx-bottom-action__row">
        <div className="trx-chip-row" style={{ flex: 1 }}>
          <button
            type="button"
            className={`trx-chip ${statusFilter === 'all' ? 'is-active' : ''}`.trim()}
            onClick={() => setStatusFilter('all')}
          >
            Semua ({orders.length})
          </button>
          {availableStatuses.map((st) => (
            <button
              key={st}
              type="button"
              className={`trx-chip ${statusFilter === st ? 'is-active' : ''}`.trim()}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" onClick={() => void loadOrders()}>
          Refresh
        </Button>
      </div>
    ) : undefined

  return (
    <StandaloneLayout
      title="Orders"
      fallbackPath="/profile"
      bottomAction={bottomAction}
    >
      <div className="trx-page">
        {authStatus === 'checking' || loading ? (
          <LoadingState label="Memuat daftar pesanan..." />
        ) : !isAuthenticated ? (
          <EmptyState
            title="Login untuk melihat pesanan"
            description="Masuk ke akun Anda untuk melihat riwayat dan status pesanan."
            actionLabel="Login"
            onAction={() => navigate('/login?redirect=/orders')}
          />
        ) : error ? (
          <ErrorState
            title="Gagal memuat pesanan"
            description={error}
            onAction={() => void loadOrders()}
          />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            title={
              orders.length === 0
                ? 'Belum ada pesanan'
                : 'Tidak ada pesanan dengan status ini'
            }
            description={
              orders.length === 0
                ? 'Pesanan yang Anda buat melalui Checkout akan tampil di sini.'
                : 'Coba ubah filter status untuk melihat pesanan lainnya.'
            }
            actionLabel={orders.length === 0 ? 'Mulai Belanja' : 'Tampilkan Semua'}
            onAction={() =>
              orders.length === 0 ? navigate('/shop') : setStatusFilter('all')
            }
          />
        ) : (
          <div className="trx-list-stack">
            {filteredOrders.map((order) => {
              const itemQty = order.items.reduce(
                (sum, item) => sum + (Number(item.quantity) || 1),
                0,
              )
              return (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="trx-order-card-link"
                >
                  <Card className="trx-order-card">
                    <div className="trx-order-card__top">
                      <strong className="trx-order-card__id">
                        {order.order_number || `Order #${order.id.slice(0, 8)}`}
                      </strong>
                      <Badge tone={getOrderStatusTone(order.status)}>
                        {order.status}
                      </Badge>
                    </div>
                    <div className="trx-order-card__meta">
                      <span>{formatOrderDate(order.created_at)}</span>
                      <span>·</span>
                      <span>{itemQty} item</span>
                    </div>
                    <div className="trx-order-card__bottom">
                      <Badge tone={getOrderStatusTone(order.payment_status)}>
                        {order.payment_status}
                      </Badge>
                      <strong className="trx-order-card__total">
                        {formatCurrency(order.total, order.currency)}
                      </strong>
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </StandaloneLayout>
  )
}
