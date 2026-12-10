export type UserAddress = {
  label?: string
  recipient?: string
  phone?: string
  line1?: string
  line2?: string
  city?: string
  state?: string
  postal_code?: string
  country?: string
  [key: string]: unknown
}

export type AuthUser = {
  id?: string | number
  phone: string
  full_name?: string | null
  name?: string | null
  email?: string | null
  avatar_url?: string | null
  is_active?: boolean
  preferences?: Record<string, unknown> | null
  user_addresses?: UserAddress[] | null
  user_wishlist?: Array<string | number> | null
  created_at?: string | null
  updated_at?: string | null
}

export type AppUser = AuthUser

export type AppSession = {
  access_token: string
  token_type: 'Bearer'
  expires_at: string
}

export type AuthSession = {
  token: string
  expiresAt?: string | null
  user: AuthUser | null
}

export type RegisterInput = {
  phone: string
  full_name: string
  password: string
  email?: string
}

export type LoginInput = {
  phone: string
  password: string
}

export type UpdateProfileInput = {
  full_name?: string
  email?: string | null
  avatar_url?: string | null
  preferences?: Record<string, unknown>
  user_addresses?: UserAddress[]
  user_wishlist?: Array<string | number>
}
