import { ApiClientError, edgeRequest, isRecord } from '../lib/api-client'
import type { ApiErrorCode } from '../types/api.types'
import type { LivechatMessage, SendLivechatInput } from '../types/livechat'

export type LivechatServiceErrorCode = ApiErrorCode

export class LivechatServiceError extends Error {
  code: LivechatServiceErrorCode
  status?: number

  constructor(
    message: string,
    code: LivechatServiceErrorCode,
    status?: number,
  ) {
    super(message)
    this.name = 'LivechatServiceError'
    this.code = code
    this.status = status
  }
}

const LIVECHAT_PATH = '/app-livechat'

function isLivechatMessage(value: unknown): value is LivechatMessage {
  if (!isRecord(value)) return false
  return typeof value.id === 'string' && typeof value.created_at === 'string'
}

function rethrowLivechatError(error: unknown): never {
  if (error instanceof LivechatServiceError) throw error
  if (error instanceof ApiClientError) {
    throw new LivechatServiceError(error.message, error.code, error.status)
  }
  throw new LivechatServiceError(
    'Tidak dapat terhubung ke layanan livechat.',
    'NETWORK',
  )
}

export async function fetchLivechatMessages(
  token: string,
  options?: { conversationId?: string },
): Promise<LivechatMessage[]> {
  try {
    const payload = await edgeRequest<{ data?: unknown }>(LIVECHAT_PATH, {
      method: 'GET',
      token,
      query: options?.conversationId
        ? { conversation_id: options.conversationId }
        : undefined,
    })

    if (!isRecord(payload) || !Array.isArray(payload.data)) {
      throw new LivechatServiceError(
        'Format daftar pesan livechat tidak valid.',
        'INVALID_RESPONSE',
      )
    }

    return payload.data
      .filter(isLivechatMessage)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
  } catch (error) {
    rethrowLivechatError(error)
  }
}

export async function sendLivechatMessage(
  token: string,
  input: string | SendLivechatInput,
): Promise<LivechatMessage> {
  const normalized: SendLivechatInput =
    typeof input === 'string'
      ? { message_type: 'text', message: input }
      : input

  const trimmedMessage = normalized.message?.trim() ?? ''
  const hasMedia = Boolean(normalized.media_url?.trim())

  if (!trimmedMessage && !hasMedia) {
    throw new LivechatServiceError('Pesan tidak boleh kosong.', 'VALIDATION')
  }

  try {
    const payload = await edgeRequest<{ data?: unknown }>(LIVECHAT_PATH, {
      method: 'POST',
      token,
      body: {
        conversation_id: normalized.conversation_id ?? null,
        message_type: normalized.message_type ?? 'text',
        message: trimmedMessage || null,
        media_url: normalized.media_url ?? null,
        metadata: normalized.metadata ?? {},
      },
    })

    if (!isRecord(payload) || !isLivechatMessage(payload.data)) {
      throw new LivechatServiceError(
        'Format respons pengiriman pesan tidak valid.',
        'INVALID_RESPONSE',
      )
    }

    return payload.data
  } catch (error) {
    rethrowLivechatError(error)
  }
}
