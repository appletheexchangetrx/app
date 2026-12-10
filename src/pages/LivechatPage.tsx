import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, type BadgeTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/ui/StateView'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import {
  fetchLivechatMessages,
  LivechatServiceError,
  sendLivechatMessage,
} from '../services/livechat.service'
import { startLivechatRealtime } from '../services/realtime.service'
import { useAuth } from '../state/authStore'
import { usePwa } from '../state/pwaStore'
import type {
  LivechatConnectionState,
  LivechatMessage,
} from '../types/livechat'

const HTTP_FALLBACK_POLL_MS = 5000

function getConnectionMeta(state: LivechatConnectionState): {
  label: string
  tone: BadgeTone
} {
  switch (state) {
    case 'realtime':
      return { label: 'Realtime', tone: 'success' }
    case 'connecting':
      return { label: 'Menghubungkan', tone: 'primary' }
    case 'offline':
      return { label: 'Offline', tone: 'danger' }
    default:
      return { label: 'HTTP Mode', tone: 'warning' }
  }
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function LivechatPage() {
  const navigate = useNavigate()
  const {
    status: authStatus,
    isAuthenticated,
    token,
    user,
    markSessionExpired,
  } = useAuth()
  const { isOnline } = usePwa()

  const [messages, setMessages] = useState<LivechatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [connectionState, setConnectionState] =
    useState<LivechatConnectionState>('connecting')
  const [connectionDetail, setConnectionDetail] = useState<string | undefined>()

  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!isOnline) {
      setConnectionState('offline')
    }
  }, [isOnline])

  const mergeMessages = useCallback((incoming: LivechatMessage[]) => {
    setMessages((prev) => {
      const byId = new Map<string, LivechatMessage>()
      for (const msg of prev) byId.set(msg.id, msg)
      for (const msg of incoming) byId.set(msg.id, msg)
      return Array.from(byId.values()).sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      )
    })
  }, [])

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!token) return
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const list = await fetchLivechatMessages(token)
        setMessages(list)
      } catch (err) {
        if (err instanceof LivechatServiceError && err.code === 'UNAUTHORIZED') {
          markSessionExpired()
          return
        }
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal memuat riwayat percakapan.',
          )
        }
      } finally {
        if (!silent) {
          setLoading(false)
        }
      }
    },
    [token, markSessionExpired],
  )

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setMessages([])
      setError(null)
      setSendError(null)
      return
    }
    void loadMessages(false)
  }, [isAuthenticated, token, loadMessages])

  useEffect(() => {
    if (!isAuthenticated || !token || !isOnline) return

    const stopRealtime = startLivechatRealtime({
      sessionToken: token,
      userId: user?.id,
      onMessage: (msg) => {
        mergeMessages([msg])
      },
      onStatusChange: (nextState, detail) => {
        setConnectionState(nextState)
        setConnectionDetail(detail)
      },
      onUnauthorized: markSessionExpired,
    })

    return () => {
      stopRealtime()
    }
  }, [isAuthenticated, token, user?.id, isOnline, mergeMessages, markSessionExpired])

  // HTTP fallback polling whenever Realtime is not active
  useEffect(() => {
    if (!isAuthenticated || !token || !isOnline) return
    if (connectionState === 'realtime') return

    const pollId = window.setInterval(() => {
      void loadMessages(true)
    }, HTTP_FALLBACK_POLL_MS)

    return () => window.clearInterval(pollId)
  }, [isAuthenticated, token, isOnline, connectionState, loadMessages])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  const activeConversationId =
    messages.find((msg) => typeof msg.conversation_id === 'string' && msg.conversation_id)
      ?.conversation_id ?? null

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!token || !isAuthenticated) {
      navigate('/login?redirect=/livechat')
      return
    }
    const text = draft.trim()
    if (!text) return

    setSending(true)
    setSendError(null)
    try {
      const created = await sendLivechatMessage(token, {
        conversation_id: activeConversationId,
        message_type: 'text',
        message: text,
      })
      mergeMessages([created])
      setDraft('')
    } catch (err) {
      if (err instanceof LivechatServiceError && err.code === 'UNAUTHORIZED') {
        markSessionExpired()
        return
      }
      setSendError(
        err instanceof Error ? err.message : 'Gagal mengirim pesan.',
      )
    } finally {
      setSending(false)
    }
  }

  const connMeta = getConnectionMeta(isOnline ? connectionState : 'offline')

  const rightAction = isAuthenticated ? (
    <Badge tone={connMeta.tone}>{connMeta.label}</Badge>
  ) : undefined

  const bottomAction = isAuthenticated ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {sendError ? (
        <span className="trx-field__error" role="alert">
          {sendError}
        </span>
      ) : null}
      <form className="trx-search-bar" onSubmit={(e) => void handleSend(e)}>
        <div className="trx-search-bar__input">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isOnline ? 'Tulis pesan untuk tim TRX...' : 'Offline — tidak dapat mengirim'
            }
            disabled={!isOnline || sending}
            aria-label="Pesan livechat"
          />
        </div>
        <Button
          type="submit"
          size="md"
          loading={sending}
          disabled={!isOnline || !draft.trim()}
        >
          Send
        </Button>
      </form>
    </div>
  ) : undefined

  return (
    <StandaloneLayout
      title="Livechat"
      rightAction={rightAction}
      bottomAction={bottomAction}
      fallbackPath="/"
    >
      <div className="trx-page trx-chat-page">
        {isAuthenticated && connectionState === 'fallback' ? (
          <div className="trx-chat-status-note">
            <span>
              {connectionDetail ||
                'Mode HTTP fallback aktif. Pesan disinkronkan secara berkala.'}
            </span>
            <button
              type="button"
              className="trx-section__link trx-link-btn"
              onClick={() => void loadMessages(false)}
            >
              Muat Ulang
            </button>
          </div>
        ) : null}

        {authStatus === 'checking' || loading ? (
          <LoadingState label="Memuat percakapan Livechat..." />
        ) : !isAuthenticated ? (
          <EmptyState
            title="Login untuk memulai Livechat"
            description="Masuk ke akun TRX App Anda agar percakapan terhubung dengan aman ke riwayat akun Anda."
            actionLabel="Login"
            onAction={() => navigate('/login?redirect=/livechat')}
          />
        ) : error ? (
          <ErrorState
            title="Gagal memuat Livechat"
            description={error}
            onAction={() => void loadMessages(false)}
          />
        ) : messages.length === 0 ? (
          <EmptyState
            title="Belum ada pesan"
            description="Kirim pesan pertama Anda di bawah untuk terhubung dengan tim Apple The Exchange TRX."
          />
        ) : (
          <div className="trx-chat-list">
            {messages.map((msg) => {
              const isMine = msg.sender_type === 'user'
              return (
                <div
                  key={msg.id}
                  className={`trx-chat-row ${isMine ? 'is-mine' : 'is-theirs'}`.trim()}
                >
                  <div className="trx-chat-bubble">
                    {msg.message ? (
                      <p className="trx-chat-bubble__text">{msg.message}</p>
                    ) : null}
                    {msg.media_url ? (
                      <a
                        href={msg.media_url}
                        target="_blank"
                        rel="noreferrer"
                        className="trx-chat-bubble__media"
                      >
                        Lihat lampiran
                      </a>
                    ) : null}
                    <span className="trx-chat-bubble__time">
                      {formatMessageTime(msg.created_at)}
                    </span>
                  </div>
                </div>
              )
            })}
            <div ref={endRef} />
          </div>
        )}
      </div>
    </StandaloneLayout>
  )
}
