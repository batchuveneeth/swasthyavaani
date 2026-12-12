import type { IncomingMessage, ServerResponse } from 'node:http'
import { parseExplainRequest, parseUnderstandRequest } from '../src/ai/validate'
import type { AiService } from './service'

export const MAX_BODY_BYTES = 8 * 1024
const RATE_LIMIT = 40 // requests per IP per window
const RATE_WINDOW_MS = 60_000

type Handler = (req: IncomingMessage, res: ServerResponse) => void

function send(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(json)
}

class BodyError extends Error {
  constructor(readonly status: 400 | 413 | 415) {
    super(`body error ${status}`)
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  if (!(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) throw new BodyError(415)
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
    size += buf.length
    if (size > MAX_BODY_BYTES) throw new BodyError(413)
    chunks.push(buf)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
  } catch {
    throw new BodyError(400)
  }
}

/** Behind nginx the client address is in X-Real-IP (set by our own proxy config). */
function clientKey(req: IncomingMessage): string {
  const real = req.headers['x-real-ip']
  return (typeof real === 'string' && real) || req.socket.remoteAddress || 'unknown'
}

export function createRateLimiter(limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS, now: () => number = Date.now) {
  const hits = new Map<string, { count: number; resetAt: number }>()
  return (key: string): boolean => {
    const t = now()
    const entry = hits.get(key)
    if (!entry || entry.resetAt <= t) {
      if (hits.size > 10_000) hits.clear() // bound memory
      hits.set(key, { count: 1, resetAt: t + windowMs })
      return true
    }
    entry.count += 1
    return entry.count <= limit
  }
}

/**
 * HTTP API for the AI layer. `service` is null when no credentials are configured: every AI
 * route then answers 503 and the app keeps working on its built-in rules.
 */
export function createApp(service: AiService | null, allow: (key: string) => boolean = createRateLimiter()): Handler {
  return (req, res) => {
    void (async () => {
      const path = (req.url ?? '').split('?')[0]
      if (req.method === 'GET' && path === '/ai/health') {
        return send(res, 200, { ai: service !== null, provider: service?.provider ?? null, model: service?.model ?? null })
      }
      const route = path === '/ai/understand' ? 'understand' : path === '/ai/explain' ? 'explain' : null
      if (!route) return send(res, 404, { error: 'not_found' })
      if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' })
      if (!service) return send(res, 503, { error: 'ai_disabled' })
      if (!allow(clientKey(req))) return send(res, 429, { error: 'rate_limited' })

      let body: unknown
      try {
        body = await readJson(req)
      } catch (e) {
        return send(res, e instanceof BodyError ? e.status : 400, { error: 'bad_request' })
      }

      // Abort the model call if the browser gives up (e.g. the user restarts).
      const abort = new AbortController()
      res.on('close', () => {
        if (!res.writableFinished) abort.abort()
      })

      if (route === 'understand') {
        const input = parseUnderstandRequest(body)
        if (!input) return send(res, 400, { error: 'bad_request' })
        const out = await service.understand(input, abort.signal)
        return out.ok ? send(res, 200, out.value) : send(res, 502, { error: out.error })
      }
      const input = parseExplainRequest(body)
      if (!input) return send(res, 400, { error: 'bad_request' })
      const out = await service.explain(input, abort.signal)
      return out.ok ? send(res, 200, { text: out.value }) : send(res, 502, { error: out.error })
    })().catch((error: unknown) => {
      console.error('[server] unexpected error', error instanceof Error ? error.name : 'unknown')
      if (!res.headersSent) send(res, 500, { error: 'internal' })
      else res.end()
    })
  }
}
