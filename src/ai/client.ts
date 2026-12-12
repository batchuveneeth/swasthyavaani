import { checkExplanation } from './guard'
import type { AiUnderstanding, ExplainRequest, UnderstandRequest } from './types'
import { parseUnderstanding } from './validate'

/*
 * Browser side of the AI layer. Every call resolves to a value or `null` (never throws), and the
 * caller falls back to the built-in rules on `null`. The API key lives only on the server.
 */

export type AiStatus = 'checking' | 'on' | 'off'
/** Which AI service the server uses; shown in the header and privacy note. */
export type AiProvider = 'gemini' | 'claude' | 'unknown'

export const HEALTH_TIMEOUT_MS = 3000
export const UNDERSTAND_TIMEOUT_MS = 9000
export const EXPLAIN_TIMEOUT_MS = 15000

function withTimeout(ms: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms)
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}

async function postJson(path: string, body: unknown, ms: number, signal?: AbortSignal): Promise<unknown> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: withTimeout(ms, signal),
    })
    if (!res.ok) return null
    return (await res.json()) as unknown
  } catch {
    // Offline, timed out, aborted, or no AI server: the caller uses the built-in rules.
    return null
  }
}

/** Is the AI server reachable and configured? Returns its provider, or null when AI is off. */
export async function fetchAiStatus(signal?: AbortSignal): Promise<AiProvider | null> {
  try {
    const res = await fetch('/ai/health', { signal: withTimeout(HEALTH_TIMEOUT_MS, signal) })
    if (!res.ok) return null
    const body = (await res.json()) as unknown
    if (typeof body !== 'object' || body === null || (body as { ai?: unknown }).ai !== true) return null
    const provider = (body as { provider?: unknown }).provider
    return provider === 'gemini' || provider === 'claude' ? provider : 'unknown'
  } catch {
    return null
  }
}

export async function requestUnderstanding(req: UnderstandRequest, signal?: AbortSignal): Promise<AiUnderstanding | null> {
  return parseUnderstanding(await postJson('/ai/understand', req, UNDERSTAND_TIMEOUT_MS, signal))
}

/** The server already checks the text; it is checked again here before it is shown. */
export async function requestExplanation(req: ExplainRequest, signal?: AbortSignal): Promise<string | null> {
  const body = await postJson('/ai/explain', req, EXPLAIN_TIMEOUT_MS, signal)
  const text = typeof body === 'object' && body !== null ? (body as { text?: unknown }).text : undefined
  if (typeof text !== 'string') return null
  const checked = checkExplanation(text)
  return checked.ok ? checked.text : null
}
