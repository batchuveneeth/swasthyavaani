import type { Answers, Lang, Patient, SymptomId, Tier } from '../domain/types'
import { checkExplanation } from './guard'
import type { AiUnderstanding, UnderstandRequest } from './types'
import { parseUnderstanding } from './validate'

/*
 * Browser side of the triage AI, which runs inside the backend (/api/triage/*). Every call resolves
 * to a value or `null` (never throws); on `null` the app uses its built-in rules. No key in the browser.
 */

export type AiStatus = 'checking' | 'on' | 'off'

export const STATUS_TIMEOUT_MS = 3000
export const UNDERSTAND_TIMEOUT_MS = 9000
export const ASSESS_TIMEOUT_MS = 10000

const TIERS: readonly Tier[] = ['emergency', 'urgent', 'nonurgent']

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
    // Offline, timed out, aborted, or backend down: the caller uses the built-in rules.
    return null
  }
}

/** Is the backend up with the triage AI configured? */
export async function fetchAiStatus(signal?: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch('/api/triage/status', { signal: withTimeout(STATUS_TIMEOUT_MS, signal) })
    if (!res.ok) return false
    const body = (await res.json()) as unknown
    return typeof body === 'object' && body !== null && (body as { enabled?: unknown }).enabled === true
  } catch {
    return false
  }
}

export async function requestUnderstanding(req: UnderstandRequest, signal?: AbortSignal): Promise<AiUnderstanding | null> {
  return parseUnderstanding(await postJson('/api/triage/understand', req, UNDERSTAND_TIMEOUT_MS, signal))
}

export interface AssessRequest {
  transcript: string
  patient: Patient | null
  symptoms: SymptomId[]
  answers: Answers
  rules_tier: Tier
  lang: Lang
}

/** The AI's pathway and guidance. `message` null = show the app's own text for that pathway. */
export interface AiAssessment {
  tier: Tier
  message: string | null
}

/** The backend applies the rules floor and checks the text; both are checked again here. */
export async function requestAssessment(req: AssessRequest, signal?: AbortSignal): Promise<AiAssessment | null> {
  const body = await postJson('/api/triage/assess', req, ASSESS_TIMEOUT_MS, signal)
  if (typeof body !== 'object' || body === null) return null
  const { tier, message } = body as { tier?: unknown; message?: unknown }
  if (typeof tier !== 'string' || !(TIERS as readonly string[]).includes(tier)) return null
  const checked = typeof message === 'string' ? checkExplanation(message) : null
  let text = checked?.ok ? checked.text : null
  if (tier === 'emergency' && text && !text.includes('108')) text = null // an emergency reply must say "call 108"
  return { tier: tier as Tier, message: text }
}
