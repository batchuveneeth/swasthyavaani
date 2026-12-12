/**
 * Registers the PWA service worker in production/browser environments.
 * Skipped in automated unit/e2e test hooks or unsupported browsers so it never interferes with tests.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null
  if (import.meta.env.MODE === 'test' || import.meta.env.MODE === 'e2e') return null
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch (err) {
    console.warn('[SwasthyaVaani] service worker registration failed', err)
    return null
  }
}
