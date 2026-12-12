import { checkExplanation } from '../src/ai/guard'
import type { AiUnderstanding, ExplainRequest, UnderstandRequest } from '../src/ai/types'
import { parseUnderstanding } from '../src/ai/validate'
import { EXPLAIN_SYSTEM, UNDERSTAND_SCHEMA, UNDERSTAND_SYSTEM, explainUserMessage, understandUserMessage } from './prompts'

/*
 * Provider-independent AI service. A provider (Gemini, Claude) only turns a system prompt + user
 * message into text; everything that keeps the app safe lives here, once: the fixed prompts,
 * JSON validation against the app's own symptom list, and the explanation guard.
 */

export type ProviderName = 'gemini' | 'claude'
export type AiErrorKind = 'refused' | 'invalid_output' | 'blocked' | 'rate_limited' | 'auth' | 'api_error' | 'timeout'
export type AiCall<T> = { ok: true; value: T } | { ok: false; error: AiErrorKind }

export interface TextProvider {
  readonly name: ProviderName
  readonly model: string
  /** `schema` set: the reply must be JSON matching it. Must never throw. */
  complete(system: string, user: string, schema: Record<string, unknown> | undefined, signal?: AbortSignal): Promise<AiCall<string>>
}

export interface AiService {
  readonly provider: ProviderName
  readonly model: string
  understand(req: UnderstandRequest, signal?: AbortSignal): Promise<AiCall<AiUnderstanding>>
  explain(req: ExplainRequest, signal?: AbortSignal): Promise<AiCall<string>>
}

/** Never log the user's words: only which call failed and why. */
export function logFailure(provider: ProviderName, error: AiErrorKind, status?: number): void {
  console.error(`[ai] ${provider} call failed: ${error}${status ? ` status=${status}` : ''}`)
}

export function createAiService(provider: TextProvider): AiService {
  return {
    provider: provider.name,
    model: provider.model,

    async understand(req, signal) {
      const res = await provider.complete(UNDERSTAND_SYSTEM, understandUserMessage(req), UNDERSTAND_SCHEMA, signal)
      if (!res.ok) return res
      let json: unknown
      try {
        json = JSON.parse(res.value)
      } catch {
        return { ok: false, error: 'invalid_output' }
      }
      const parsed = parseUnderstanding(json)
      return parsed ? { ok: true, value: parsed } : { ok: false, error: 'invalid_output' }
    },

    async explain(req, signal) {
      const res = await provider.complete(EXPLAIN_SYSTEM, explainUserMessage(req), undefined, signal)
      if (!res.ok) return res
      const checked = checkExplanation(res.value)
      if (!checked.ok) {
        console.error(`[ai] explanation blocked by guard: ${checked.reason}`)
        return { ok: false, error: 'blocked' }
      }
      return { ok: true, value: checked.text }
    },
  }
}
