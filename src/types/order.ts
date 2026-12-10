export type OrderLineItem = {
  product_id: number | string
  title?: string
  color?: string | null
  size?: string | null
  image_link?: string | null
  price: number
  quantity: number
}

export type OrderRecord = {
  id: string
  order_number: string | null
  user_id: string
  user_phone: string
  items: OrderLineItem[]
  shipping_address: Record<string, unknown>
  payment: Record<string, unknown>
  tracking: unknown[]
  subtotal: number
  discount: number
  shipping_fee: number
  total: number
  currency: string
  status: string
  payment_status: string
  notes: string | null
  created_at: string
  updated_at: string
}

export type AppOrder = OrderRecord

export type CreateOrderInput = {
  items: OrderLineItem[]
  shipping_address?: Record<string, unknown>
  payment?: Record<string, unknown>
  subtotal: number
  discount?: number
  shipping_fee?: number
  total: number
  currency: string
  notes?: string | null
}
