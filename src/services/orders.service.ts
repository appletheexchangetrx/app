import { ApiClientError, edgeRequest, isRecord } from '../lib/api-client'
import type { ApiErrorCode } from '../types/api.types'
import type { CreateOrderInput, OrderRecord } from '../types/order'

export type OrderServiceErrorCode = ApiErrorCode

export class OrderServiceError extends Error {
  code: OrderServiceErrorCode
  status?: number

  constructor(message: string, code: OrderServiceErrorCode, status?: number) {
    super(message)
    this.name = 'OrderServiceError'
    this.code = code
    this.status = status
  }
}

const ORDERS_PATH = '/app-orders'

function isOrderRecord(value: unknown): value is OrderRecord {
  if (!isRecord(value)) return false
  return typeof value.id === 'string' && Array.isArray(value.items)
}

function rethrowOrderError(error: unknown): never {
  if (error instanceof OrderServiceError) throw error
  if (error instanceof ApiClientError) {
    throw new OrderServiceError(error.message, error.code, error.status)
  }
  throw new OrderServiceError(
    'Tidak dapat terhubung ke layanan pesanan. Periksa koneksi Anda.',
    'NETWORK',
  )
}

export async function fetchOrders(
  token: string,
  options?: { orderNumber?: string },
): Promise<OrderRecord[]> {
  try {
    const payload = await edgeRequest<{ data?: unknown }>(ORDERS_PATH, {
      method: 'GET',
      token,
      query: options?.orderNumber
        ? { order_number: options.orderNumber }
        : undefined,
    })

    if (!isRecord(payload) || !Array.isArray(payload.data)) {
      throw new OrderServiceError(
        'Format daftar pesanan tidak valid.',
        'INVALID_RESPONSE',
      )
    }

    return payload.data.filter(isOrderRecord)
  } catch (error) {
    rethrowOrderError(error)
  }
}

export async function createOrder(
  token: string,
  input: CreateOrderInput,
): Promise<OrderRecord> {
  try {
    const body: Record<string, unknown> = {
      items: input.items,
      subtotal: input.subtotal,
      total: input.total,
      currency: input.currency,
    }

    if (input.shipping_address !== undefined) {
      body.shipping_address = input.shipping_address
    }
    if (input.payment !== undefined) {
      body.payment = input.payment
    }
    if (input.discount !== undefined) {
      body.discount = input.discount
    }
    if (input.shipping_fee !== undefined) {
      body.shipping_fee = input.shipping_fee
    }
    if (input.notes?.trim()) {
      body.notes = input.notes.trim()
    }

    const payload = await edgeRequest<{ data?: unknown }>(ORDERS_PATH, {
      method: 'POST',
      token,
      body,
    })

    if (!isRecord(payload) || !isOrderRecord(payload.data)) {
      throw new OrderServiceError(
        'Format respons pembuatan pesanan tidak valid.',
        'INVALID_RESPONSE',
      )
    }

    return payload.data
  } catch (error) {
    rethrowOrderError(error)
  }
}
