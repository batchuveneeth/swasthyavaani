import Anthropic from '@anthropic-ai/sdk'
import { GoogleGenAI } from '@google/genai'
import { DEFAULT_CLAUDE_MODEL, claudeProvider } from './claude'
import { DEFAULT_GEMINI_MODEL, geminiProvider } from './gemini'
import { createAiService, type AiService, type ProviderName } from './service'

/*
 * Picks the AI provider from the environment (shared by the server and the eval runner).
 *
 *   SWASTHYA_AI=off              → AI off (built-in rules only)
 *   AI_PROVIDER=gemini|claude    → force a provider
 *   otherwise: GEMINI_API_KEY (or GOOGLE_API_KEY) → Gemini; ANTHROPIC_API_KEY → Claude
 *   SWASTHYA_AI=on + no key      → Claude via an `ant auth login` profile
 *   AI_MODEL                     → model override (ANTHROPIC_MODEL also works for Claude)
 */

export type Env = Record<string, string | undefined>

export type AiChoice = { provider: ProviderName; model: string; key: string | undefined } | { provider: null; reason: string }

export function chooseProvider(env: Env): AiChoice {
  const mode = (env.SWASTHYA_AI ?? '').toLowerCase()
  if (mode === 'off') return { provider: null, reason: 'SWASTHYA_AI=off' }
  const geminiKey = env.GEMINI_API_KEY || env.GOOGLE_API_KEY
  const claudeKey = env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN
  const forced = (env.AI_PROVIDER ?? '').toLowerCase()

  const gemini = (): AiChoice =>
    geminiKey
      ? { provider: 'gemini', model: env.AI_MODEL || DEFAULT_GEMINI_MODEL, key: geminiKey }
      : { provider: null, reason: 'AI_PROVIDER=gemini but GEMINI_API_KEY is not set' }
  const claude = (): AiChoice =>
    claudeKey || mode === 'on'
      ? { provider: 'claude', model: env.AI_MODEL || env.ANTHROPIC_MODEL || DEFAULT_CLAUDE_MODEL, key: claudeKey }
      : { provider: null, reason: 'AI_PROVIDER=claude but ANTHROPIC_API_KEY is not set' }

  if (forced === 'gemini') return gemini()
  if (forced === 'claude') return claude()
  if (forced) return { provider: null, reason: `unknown AI_PROVIDER "${forced}"` }
  if (geminiKey) return gemini()
  if (claudeKey || mode === 'on') return claude()
  return { provider: null, reason: 'no GEMINI_API_KEY or ANTHROPIC_API_KEY set' }
}

export function serviceFromEnv(env: Env): { service: AiService | null; reason?: string } {
  const choice = chooseProvider(env)
  if (!choice.provider) return { service: null, reason: choice.reason }
  if (choice.provider === 'gemini') {
    return { service: createAiService(geminiProvider(new GoogleGenAI({ apiKey: choice.key }), choice.model)) }
  }
  // No key here means an `ant auth login` profile, which the SDK finds on its own.
  return { service: createAiService(claudeProvider(new Anthropic(), choice.model)) }
}
