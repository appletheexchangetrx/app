import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  AuthServiceError,
  fetchProfile,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from '../services/auth.service'
import { disconnectAllRealtime } from '../services/realtime.service'
import type {
  AuthUser,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '../types/auth'

const SESSION_STORAGE_KEY = 'trx_custom_session_v1'

type StoredSession = {
  token: string
  expiresAt?: string | null
  user?: AuthUser | null
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const rec = parsed as Record<string, unknown>
    if (typeof rec.token !== 'string' || !rec.token.trim()) return null
    return {
      token: rec.token,
      expiresAt: typeof rec.expiresAt === 'string' ? rec.expiresAt : null,
      user:
        rec.user && typeof rec.user === 'object'
          ? (rec.user as AuthUser)
          : null,
    }
  } catch {
    return null
  }
}

function writeStoredSession(session: StoredSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated'

type AuthContextValue = {
  status: AuthStatus
  isAuthenticated: boolean
  token: string | null
  user: AuthUser | null
  sessionExpired: boolean
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  updateUserProfile: (input: UpdateProfileInput) => Promise<void>
  markSessionExpired: () => void
  clearSessionExpiredNotice: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readStoredSession(), [])
  const [token, setToken] = useState<string | null>(initial?.token ?? null)
  const [user, setUser] = useState<AuthUser | null>(initial?.user ?? null)
  const [status, setStatus] = useState<AuthStatus>(
    initial?.token ? 'checking' : 'unauthenticated',
  )
  const [sessionExpired, setSessionExpired] = useState(false)

  const clearSession = useCallback((expired: boolean) => {
    setToken(null)
    setUser(null)
    setStatus('unauthenticated')
    setSessionExpired(expired)
    writeStoredSession(null)
    void disconnectAllRealtime()
  }, [])

  const markSessionExpired = useCallback(() => {
    clearSession(true)
  }, [clearSession])

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpired(false)
  }, [])

  useEffect(() => {
    if (!initial?.token) return

    let active = true
    void (async () => {
      try {
        const freshUser = await fetchProfile(initial.token)
        if (!active) return
        setUser(freshUser)
        setStatus('authenticated')
        writeStoredSession({
          token: initial.token,
          expiresAt: initial.expiresAt,
          user: freshUser,
        })
      } catch (error) {
        if (!active) return
        if (error instanceof AuthServiceError && error.code === 'UNAUTHORIZED') {
          clearSession(true)
        } else {
          // Keep session when offline/network error occurs; profile can be retried
          setStatus('authenticated')
        }
      }
    })()

    return () => {
      active = false
    }
  }, [initial, clearSession])

  const login = useCallback(async (input: LoginInput) => {
    const session = await loginUser(input)
    let resolvedUser = session.user
    if (!resolvedUser) {
      try {
        resolvedUser = await fetchProfile(session.token)
      } catch {
        resolvedUser = { phone: input.phone.trim() }
      }
    }
    setToken(session.token)
    setUser(resolvedUser)
    setStatus('authenticated')
    setSessionExpired(false)
    writeStoredSession({
      token: session.token,
      expiresAt: session.expiresAt,
      user: resolvedUser,
    })
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const createdUser = await registerUser(input)
    const session = await loginUser({
      phone: input.phone.trim(),
      password: input.password,
    })
    const resolvedUser = session.user ??
      createdUser ?? {
        phone: input.phone.trim(),
        full_name: input.full_name.trim(),
      }
    setToken(session.token)
    setUser(resolvedUser)
    setStatus('authenticated')
    setSessionExpired(false)
    writeStoredSession({
      token: session.token,
      expiresAt: session.expiresAt,
      user: resolvedUser,
    })
  }, [])

  const logout = useCallback(async () => {
    const activeToken = token
    clearSession(false)
    if (activeToken) {
      try {
        await logoutUser(activeToken)
      } catch {
        // Local session already invalidated; ignore server logout network error
      }
    }
  }, [token, clearSession])

  const refreshProfile = useCallback(async () => {
    if (!token) {
      clearSession(true)
      return
    }
    try {
      const freshUser = await fetchProfile(token)
      setUser(freshUser)
      setStatus('authenticated')
      writeStoredSession({ token, user: freshUser })
    } catch (error) {
      if (error instanceof AuthServiceError && error.code === 'UNAUTHORIZED') {
        clearSession(true)
      }
      throw error
    }
  }, [token, clearSession])

  const updateUserProfile = useCallback(
    async (input: UpdateProfileInput) => {
      if (!token) {
        clearSession(true)
        throw new AuthServiceError('Sesi tidak valid.', 'UNAUTHORIZED', 401)
      }
      try {
        const updated = await updateProfile(token, input)
        const merged: AuthUser = {
          ...(user ?? { phone: updated.phone }),
          ...updated,
          phone: updated.phone || user?.phone || '',
        }
        setUser(merged)
        writeStoredSession({ token, user: merged })
      } catch (error) {
        if (error instanceof AuthServiceError && error.code === 'UNAUTHORIZED') {
          clearSession(true)
        }
        throw error
      }
    },
    [token, user, clearSession],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      isAuthenticated: status === 'authenticated' && Boolean(token),
      token,
      user,
      sessionExpired,
      login,
      register,
      logout,
      refreshProfile,
      updateUserProfile,
      markSessionExpired,
      clearSessionExpiredNotice,
    }),
    [
      status,
      token,
      user,
      sessionExpired,
      login,
      register,
      logout,
      refreshProfile,
      updateUserProfile,
      markSessionExpired,
      clearSessionExpiredNotice,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
