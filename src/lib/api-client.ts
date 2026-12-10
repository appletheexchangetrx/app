import { supabasePublishableKey, supabaseUrl } from './supabaseClient'
import type { ApiErrorCode, ApiRequestOptions } from '../types/api.types'

const DEFAULT_TIMEOUT_MS = 15000

export class ApiClientError extends Error {
  code: ApiErrorCode
  status?: number

  constructor(message: string, code: ApiErrorCode, status?: number) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function extractApiErrorMessage(
  payload: unknown,
  fallback: string,
): string {
  if (isRecord(payload)) {
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error
    }
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message
    }
  }
  return fallback
}

export function mapHttpStatusToErrorCode(status: number): ApiErrorCode {
  switch (status) {
    case 400:
    case 422:
      return 'VALIDATION'
    case 401:
      return 'UNAUTHORIZED'
    case 404:
      return 'NOT_FOUND'
    case 405:
      return 'METHOD_NOT_ALLOWED'
    case 409:
      return 'CONFLICT'
    case 503:
      return 'SERVICE_UNAVAILABLE'
    default:
      return status >= 500 ? 'SERVER_ERROR' : 'HTTP'
  }
}

export async function edgeRequest<T = unknown>(
  functionPath: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedPath = functionPath.startsWith('/')
    ? functionPath
    : `/${functionPath}`
  const url = new URL(`${supabaseUrl}/functions/v1${normalizedPath}`)

  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        url.searchParams.set(key, String(value))
      }
    }
  }

  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  const externalSignal = options.signal
  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      globalThis.clearTimeout(timeoutId)
      throw new ApiClientError('Permintaan dibatalkan.', 'ABORTED')
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  const headers: Record<string, string> = {
    apikey: supabasePublishableKey,
    Accept: 'application/json',
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  if (options.body) {
    headers['Content-Type'] = 'application/json'
  }

  try {
    const response = await fetch(url.toString(), {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    })

    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }

    if (!response.ok) {
      const code = mapHttpStatusToErrorCode(response.status)
      const fallback = `Permintaan ke layanan gagal (HTTP ${response.status}).`
      throw new ApiClientError(
        extractApiErrorMessage(payload, fallback),
        code,
        response.status,
      )
    }

    if (isRecord(payload) && payload.success === false) {
      throw new ApiClientError(
        extractApiErrorMessage(payload, 'Operasi gagal diproses server.'),
        'VALIDATION',
        response.status,
      )
    }

    return payload as T
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw new ApiClientError('Permintaan dibatalkan.', 'ABORTED')
      }
      throw new ApiClientError(
        'Waktu koneksi ke server habis. Silakan coba lagi.',
        'NETWORK',
      )
    }
    throw new ApiClientError(
      'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      'NETWORK',
    )
  } finally {
    globalThis.clearTimeout(timeoutId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}
