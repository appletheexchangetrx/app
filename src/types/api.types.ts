export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'CONFLICT'
  | 'SERVER_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'NETWORK'
  | 'HTTP'
  | 'INVALID_RESPONSE'
  | 'ABORTED'

export interface ApiErrorPayload {
  success?: boolean
  error?: string
  message?: string
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  token?: string | null
  query?: Record<string, string | number | boolean | null | undefined>
  body?: Record<string, unknown>
  timeoutMs?: number
  signal?: AbortSignal
}
