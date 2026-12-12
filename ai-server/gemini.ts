import { ApiError, FinishReason, HarmBlockThreshold, HarmCategory, ThinkingLevel, type GoogleGenAI } from '@google/genai'
import { logFailure, type AiCall, type AiErrorKind, type TextProvider } from './service'

/**
 * Default Gemini model: Google's recommended Flash-Lite for new projects, with a free tier
 * (checked 2026-12-10 on aistudio.google.com/docs/models). gemini-2.5-flash-lite is cheaper on the
 * paid tier but only open to accounts that used 2.5 models before; set AI_MODEL to try it.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

const BLOCKED_FINISH: ReadonlySet<string> = new Set([
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.BLOCKLIST,
  FinishReason.SPII,
  FinishReason.RECITATION,
])

function classify(error: unknown): { kind: AiErrorKind; status?: number } {
  if (error instanceof ApiError) {
    if (error.status === 429) return { kind: 'rate_limited', status: 429 }
    // Google answers an invalid key with 400 "API key not valid", not 401.
    if (error.status === 401 || error.status === 403 || (error.status === 400 && /api.?key/i.test(error.message))) return { kind: 'auth', status: error.status }
    return { kind: 'api_error', status: error.status }
  }
  if (error instanceof Error && (error.name === 'AbortError' || /abort|timed? ?out/i.test(error.message))) return { kind: 'timeout' }
  return { kind: 'api_error' }
}

export function geminiProvider(client: GoogleGenAI, model: string = DEFAULT_GEMINI_MODEL): TextProvider {
  return {
    name: 'gemini',
    model,
    async complete(system, user, schema, signal): Promise<AiCall<string>> {
      try {
        const res = await client.models.generateContent({
          model,
          contents: user,
          config: {
            systemInstruction: system,
            maxOutputTokens: 1024,
            // Minimal thinking: a fast, cheap mapping task.
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            ...(schema ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}),
            // People describe emergencies (self-harm, poisoning, bleeding). Default filters could
            // block exactly those descriptions; the reply is constrained to symptom IDs or guarded
            // text, so only clearly high-risk content is blocked here.
            safetySettings: [
              { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
              { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
            ],
            abortSignal: signal,
            httpOptions: { timeout: 20_000 },
          },
        })
        if (res.promptFeedback?.blockReason) return { ok: false, error: 'refused' }
        const finish = res.candidates?.[0]?.finishReason
        if (finish && BLOCKED_FINISH.has(finish)) return { ok: false, error: 'refused' }
        if (finish === FinishReason.MAX_TOKENS) return { ok: false, error: 'invalid_output' }
        const text = res.text
        return text ? { ok: true, value: text } : { ok: false, error: 'invalid_output' }
      } catch (error) {
        const { kind, status } = classify(error)
        logFailure('gemini', kind, status)
        return { ok: false, error: kind }
      }
    },
  }
}
