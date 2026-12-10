import { ApiClientError, edgeRequest, isRecord } from '../lib/api-client'
import type { ApiErrorCode } from '../types/api.types'
import type {
  AuthSession,
  AuthUser,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
  UserAddress,
} from '../types/auth'

export type AuthServiceErrorCode = ApiErrorCode

export class AuthServiceError extends Error {
  code: AuthServiceErrorCode
  status?: number

  constructor(message: string, code: AuthServiceErrorCode, status?: number) {
    super(message)
    this.name = 'AuthServiceError'
    this.code = code
    this.status = status
  }
}

const USERS_PATH = '/app-users'

function rethrowAuthError(error: unknown): never {
  if (error instanceof AuthServiceError) throw error
  if (error instanceof ApiClientError) {
    throw new AuthServiceError(error.message, error.code, error.status)
  }
  throw new AuthServiceError(
    'Terjadi kesalahan pada layanan akun.',
    'NETWORK',
  )
}

function extractUser(payload: unknown): AuthUser | null {
  if (!isRecord(payload)) return null

  const candidates: unknown[] = [
    payload.user,
    isRecord(payload.data) ? payload.data.user : undefined,
    payload.profile,
    isRecord(payload.data) ? payload.data.profile : undefined,
    payload.data,
    payload,
  ]

  for (const candidate of candidates) {
    if (!isRecord(candidate)) continue
    const phone =
      typeof candidate.phone === 'string' ? candidate.phone : undefined
    const fullName =
      typeof candidate.full_name === 'string'
        ? candidate.full_name
        : typeof candidate.name === 'string'
          ? candidate.name
          : null

    if (phone || fullName || candidate.id !== undefined) {
      return {
        id:
          typeof candidate.id === 'string' || typeof candidate.id === 'number'
            ? candidate.id
            : undefined,
        phone: phone ?? '',
        full_name: fullName,
        name: typeof candidate.name === 'string' ? candidate.name : fullName,
        email: typeof candidate.email === 'string' ? candidate.email : null,
        avatar_url:
          typeof candidate.avatar_url === 'string'
            ? candidate.avatar_url
            : null,
        is_active:
          typeof candidate.is_active === 'boolean'
            ? candidate.is_active
            : undefined,
        preferences: isRecord(candidate.preferences)
          ? candidate.preferences
          : null,
        user_addresses: Array.isArray(candidate.user_addresses)
          ? (candidate.user_addresses.filter(isRecord) as UserAddress[])
          : null,
        user_wishlist: Array.isArray(candidate.user_wishlist)
          ? candidate.user_wishlist.filter(
              (item): item is string | number =>
                typeof item === 'string' || typeof item === 'number',
            )
          : null,
        created_at:
          typeof candidate.created_at === 'string'
            ? candidate.created_at
            : null,
        updated_at:
          typeof candidate.updated_at === 'string'
            ? candidate.updated_at
            : null,
      }
    }
  }

  return null
}

function extractSession(payload: unknown): AuthSession {
  if (!isRecord(payload)) {
    throw new AuthServiceError(
      'Format respons autentikasi tidak valid.',
      'INVALID_RESPONSE',
    )
  }

  const dataObj = isRecord(payload.data) ? payload.data : undefined
  const sessionObj = isRecord(payload.session)
    ? payload.session
    : isRecord(dataObj?.session)
      ? dataObj.session
      : undefined

  const tokenCandidates = [
    payload.access_token,
    payload.session_token,
    payload.token,
    dataObj?.access_token,
    dataObj?.session_token,
    dataObj?.token,
    sessionObj?.access_token,
    sessionObj?.session_token,
    sessionObj?.token,
  ]

  const token = tokenCandidates.find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0,
  )

  if (!token) {
    throw new AuthServiceError(
      'Token sesi tidak ditemukan pada respons server.',
      'INVALID_RESPONSE',
    )
  }

  const expiresAtCandidates = [
    payload.expires_at,
    dataObj?.expires_at,
    sessionObj?.expires_at,
  ]
  const expiresAt =
    expiresAtCandidates.find((v): v is string => typeof v === 'string') ?? null

  return {
    token,
    expiresAt,
    user: extractUser(payload),
  }
}

export async function registerUser(input: RegisterInput): Promise<AuthUser | null> {
  try {
    const body: Record<string, unknown> = {
      action: 'register',
      phone: input.phone.trim(),
      full_name: input.full_name.trim(),
      password: input.password,
    }
    if (input.email?.trim()) {
      body.email = input.email.trim()
    }

    const payload = await edgeRequest(USERS_PATH, {
      method: 'POST',
      body,
    })
    return extractUser(payload)
  } catch (error) {
    rethrowAuthError(error)
  }
}

export async function loginUser(input: LoginInput): Promise<AuthSession> {
  try {
    const payload = await edgeRequest(USERS_PATH, {
      method: 'POST',
      body: {
        action: 'login',
        phone: input.phone.trim(),
        password: input.password,
      },
    })
    return extractSession(payload)
  } catch (error) {
    rethrowAuthError(error)
  }
}

export async function fetchProfile(token: string): Promise<AuthUser> {
  try {
    const payload = await edgeRequest(USERS_PATH, {
      method: 'GET',
      token,
    })
    const user = extractUser(payload)
    if (!user) {
      throw new AuthServiceError(
        'Data profil tidak tersedia pada respons server.',
        'INVALID_RESPONSE',
      )
    }
    if (user.is_active === false) {
      throw new AuthServiceError(
        'Akun Anda tidak aktif. Hubungi dukungan pelanggan.',
        'UNAUTHORIZED',
        401,
      )
    }
    return user
  } catch (error) {
    rethrowAuthError(error)
  }
}

export async function updateProfile(
  token: string,
  input: UpdateProfileInput,
): Promise<AuthUser> {
  try {
    const body: Record<string, unknown> = { action: 'update' }

    if (input.full_name !== undefined) {
      body.full_name = input.full_name.trim()
    }
    if (input.email !== undefined) {
      body.email = input.email ? input.email.trim() : null
    }
    if (input.avatar_url !== undefined) {
      body.avatar_url = input.avatar_url ? input.avatar_url.trim() : null
    }
    if (input.preferences !== undefined) {
      body.preferences = input.preferences
    }
    if (input.user_addresses !== undefined) {
      body.user_addresses = input.user_addresses
    }
    if (input.user_wishlist !== undefined) {
      body.user_wishlist = input.user_wishlist
    }

    const payload = await edgeRequest(USERS_PATH, {
      method: 'PATCH',
      token,
      body,
    })
    const user = extractUser(payload)
    return (
      user ?? {
        phone: '',
        full_name: input.full_name?.trim() ?? null,
        name: input.full_name?.trim() ?? null,
        email: input.email ?? null,
      }
    )
  } catch (error) {
    rethrowAuthError(error)
  }
}

export async function logoutUser(token: string): Promise<void> {
  try {
    await edgeRequest(USERS_PATH, {
      method: 'POST',
      token,
      body: {
        action: 'logout',
      },
    })
  } catch (error) {
    rethrowAuthError(error)
  }
}
