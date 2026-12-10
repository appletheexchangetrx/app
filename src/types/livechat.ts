export type LivechatMessage = {
  id: string
  conversation_id: string
  user_id: string
  user_phone: string
  sender_type: string
  message_type: string
  message: string | null
  media_url: string | null
  status: string
  is_read: boolean
  read_at: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type LivechatMessageType = 'text' | 'image' | 'video' | 'audio' | 'file'

export type AppLivechatMessage = LivechatMessage

export type SendLivechatInput = {
  conversation_id?: string | null
  message_type?: LivechatMessageType
  message?: string | null
  media_url?: string | null
  metadata?: Record<string, unknown>
}

export type RealtimeTokenResponse = {
  access_token: string
  token_type: string
  expires_in: number
  expires_at: string
  app_role: string
}

export type LivechatConnectionState =
  | 'connecting'
  | 'realtime'
  | 'fallback'
  | 'offline'
