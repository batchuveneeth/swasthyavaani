/* SwasthyaVaani Service Worker: app-shell offline cache + Web Push handlers (never caches /api/* PII). */
const SHELL_CACHE = 'swasthyavaani-shell-v1'
const SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html').then((r) => r || Response.error())),
    )
    return
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/'))) {
            const copy = response.clone()
            void caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        }),
    ),
  )
})

self.addEventListener('push', (event) => {
  let payload = {
    title: 'SwasthyaVaani · స్వాస్థ్యవాణి',
    body: 'మందులు వేసుకునే సమయం అయింది · Time for your medicine',
    groupId: '',
    url: '/?reminder=1',
  }
  try {
    if (event.data) payload = { ...payload, ...event.data.json() }
  } catch {
    // Keep default Telugu+English reminder text if push payload is plain text
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.groupId ? `sv-reminder-${payload.groupId}` : 'sv-reminder',
      data: { groupId: payload.groupId, url: payload.url },
      actions: [
        { action: 'taken', title: 'Taken · వేసుకున్నాను' },
        { action: 'snooze', title: 'Remind in 15 min' },
        { action: 'skip', title: 'Skip · వద్దు' },
      ],
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const action = event.action || ''
  const groupId = data.groupId || ''

  const handleAction = async () => {
    if (groupId && (action === 'taken' || action === 'snooze' || action === 'skip')) {
      try {
        await fetch(`/api/reminders/${encodeURIComponent(groupId)}/respond`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: action === 'snooze' ? 'snooze' : action, source: 'push_action' }),
        })
      } catch {
        // If offline or backend unavailable, fall through to open the app
      }
      if (action === 'snooze') return
    }

    const targetUrl = groupId ? `/?reminder=${encodeURIComponent(groupId)}` : data.url || '/'
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windowClients) {
      if ('focus' in client) {
        await client.focus()
        if ('navigate' in client) await client.navigate(targetUrl)
        return
      }
    }
    await self.clients.openWindow(targetUrl)
  }

  event.waitUntil(handleAction())
})
