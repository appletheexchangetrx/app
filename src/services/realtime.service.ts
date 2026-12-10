import type { RealtimeChannel } from '@supabase/supabase-js'
import { ApiClientError, edgeRequest, isRecord } from '../lib/api-client'
import { supabase } from '../lib/supabaseClient'
import type {
  LivechatConnectionState,
  LivechatMessage,
  RealtimeTokenResponse,
} from '../types/livechat'

const REALTIME_TOKEN_PATH = '/app-realtime-auth/token'
const TOKEN_REFRESH_INTERVAL_MS = 8 * 60 * 1000 // ~8 minutes for 10-minute RS256 JWT

export class RealtimeAuthError extends Error {
  status?: number
  isUnauthorized: boolean

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'RealtimeAuthError'
    this.status = status
    this.isUnauthorized = status === 401
  }
}

export async function fetchRealtimeToken(
  customSessionToken: string,
): Promise<RealtimeTokenResponse> {
  try {
    const payload = await edgeRequest<unknown>(REALTIME_TOKEN_PATH, {
      method: 'POST',
      token: customSessionToken,
      body: {},
    })

    if (
      !isRecord(payload) ||
      typeof payload.access_token !== 'string' ||
      !payload.access_token.trim()
    ) {
      throw new RealtimeAuthError('Token Realtime tidak valid.')
    }

    return payload as RealtimeTokenResponse
  } catch (error) {
    if (error instanceof RealtimeAuthError) throw error
    if (error instanceof ApiClientError) {
      throw new RealtimeAuthError(error.message, error.status)
    }
    throw new RealtimeAuthError('Gagal mendapatkan token Realtime.')
  }
}

export async function disconnectAllRealtime(): Promise<void> {
  try {
    await supabase.removeAllChannels()
  } catch {
    // Ignore cleanup errors when no channel is active
  }
}

type SubscriptionOptions = {
  sessionToken: string
  userId?: string | number
  onMessage: (message: LivechatMessage) => void
  onStatusChange: (status: LivechatConnectionState, detail?: string) => void
  onUnauthorized?: () => void
}

export function startLivechatRealtime({
  sessionToken,
  userId,
  onMessage,
  onStatusChange,
  onUnauthorized,
}: SubscriptionOptions): () => void {
  let disposed = false
  let channel: RealtimeChannel | null = null
  let refreshTimer: number | null = null
  let hadSignerError = false

  const refreshToken = async (): Promise<boolean> => {
    try {
      const tokenData = await fetchRealtimeToken(sessionToken)
      if (disposed) return false
      await supabase.realtime.setAuth(tokenData.access_token)
      return true
    } catch (error) {
      if (disposed) return false
      if (error instanceof RealtimeAuthError && error.isUnauthorized) {
        onUnauthorized?.()
        return false
      }
      onStatusChange(
        'fallback',
        error instanceof Error ? error.message : 'Realtime tidak tersedia',
      )
      return false
    }
  }

  void (async () => {
    onStatusChange('connecting')
    const ok = await refreshToken()
    if (!ok || disposed) return

    const channelName = `app_livechat:${String(userId ?? 'customer')}`
    const filter = userId ? `user_id=eq.${String(userId)}` : undefined

    channel = supabase.channel(channelName).on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'app_livechat',
        ...(filter ? { filter } : {}),
      },
      (payload) => {
        if (disposed) return
        const row = payload.new as LivechatMessage | undefined
        if (row && typeof row.id === 'string') {
          onMessage(row)
        }
      },
    )

    channel.subscribe((status, err) => {
      if (disposed) return
      if (status === 'SUBSCRIBED') {
        if (hadSignerError) {
          onStatusChange(
            'fallback',
            'Realtime JWKS bermasalah — menggunakan sinkronisasi HTTP otomatis.',
          )
        } else {
          onStatusChange('realtime')
        }
        return
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        if (err?.message?.includes('JwtSignerError')) {
          hadSignerError = true
        }
        onStatusChange(
          'fallback',
          err?.message || 'Koneksi Realtime terputus, beralih ke mode HTTP.',
        )
        return
      }
      if (status === 'CLOSED') {
        onStatusChange('fallback')
      }
    })

    refreshTimer = window.setInterval(() => {
      void refreshToken()
    }, TOKEN_REFRESH_INTERVAL_MS)
  })()

  return () => {
    disposed = true
    if (refreshTimer !== null) {
      window.clearInterval(refreshTimer)
    }
    if (channel) {
      void supabase.removeChannel(channel)
    }
  }
}
