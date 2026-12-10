const CACHE_VERSION = 'v1.6.0'
const STATIC_CACHE = `trx-static-${CACHE_VERSION}`
const PRODUCT_CACHE = `trx-products-${CACHE_VERSION}`

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
]

const SENSITIVE_PATH_FRAGMENTS = [
  '/functions/v1/app-users',
  '/functions/v1/app-orders',
  '/functions/v1/app-livechat',
  '/functions/v1/app-realtime-auth',
  '/auth/',
  '/realtime/',
]

function isSensitiveRequest(request, url) {
  if (request.headers.has('authorization')) return true
  if (request.method !== 'GET') return true
  return SENSITIVE_PATH_FRAGMENTS.some((fragment) =>
    url.pathname.includes(fragment),
  )
}

function isProductApiRequest(url) {
  return (
    url.origin === 'https://axednjikcambzbkxyqpp.supabase.co' &&
    url.pathname.startsWith('/functions/v1/app-get-products')
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== PRODUCT_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Strictly never intercept or cache auth, orders, livechat, realtime, or non-GET calls
  if (isSensitiveRequest(request, url)) {
    return
  }

  // Freshness-aware network-first strategy with cache fallback for public product catalog
  if (isProductApiRequest(url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            void caches
              .open(PRODUCT_CACHE)
              .then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(async () => {
          const cached = await caches.match(request)
          if (cached) return cached
          return new Response(
            JSON.stringify({
              success: false,
              error: 'Anda sedang offline dan data produk belum tersimpan di cache.',
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            },
          )
        }),
    )
    return
  }

  // Only cache same-origin GET requests
  if (url.origin !== self.location.origin) {
    return
  }

  // SPA navigation shell: network-first with offline index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            void caches
              .open(STATIC_CACHE)
              .then((cache) => cache.put('/index.html', copy))
          }
          return response
        })
        .catch(async () => {
          const cachedShell =
            (await caches.match('/index.html')) || (await caches.match('/'))
          return (
            cachedShell ||
            new Response('Offline — TRX App tidak dapat dimuat.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          )
        }),
    )
    return
  }

  // Static assets: stale-while-revalidate within versioned cache
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            void caches
              .open(STATIC_CACHE)
              .then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached)

      return cached || networkFetch
    }),
  )
})
