import Anthropic from '@anthropic-ai/sdk'
import { logFailure, type AiCall, type AiErrorKind, type TextProvider } from './service'

/** Default Claude model: the cheapest current one (owner's choice, 2026-12-10). */
export const DEFAULT_CLAUDE_MODEL = 'claude-haiku-5-5'

/** Models that accept server-side refusal fallbacks (Claude Haiku 5.5 does not). */
function supportsFallbacks(model: string): boolean {
  return /^claude-(opus-5|fable-5|sonnet-5-5|mythos-5)/.test(model)
}

function classify(error: unknown): AiErrorKind {
  if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.APIUserAbortError) return 'timeout'
  if (error instanceof Anthropic.RateLimitError) return 'rate_limited'
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return 'auth'
  return 'api_error'
}

export function claudeProvider(client: Anthropic, model: string = DEFAULT_CLAUDE_MODEL): TextProvider {
  const fallback = supportsFallbacks(model)
    ? { betas: ['server-side-fallback-2026-07-01'] as Anthropic.Beta.AnthropicBeta[], fallbacks: 'default' as const }
    : {}

  return {
    name: 'claude',
    model,
    async complete(system, user, schema, signal): Promise<AiCall<string>> {
      try {
        const message = await client.beta.messages.create(
          {
            model,
            max_tokens: 2048,
            ...fallback,
            // Thinking stays adaptive; low effort keeps the voice turn fast.
            output_config: schema ? { effort: 'low', format: { type: 'json_schema', schema } } : { effort: 'low' },
            system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
            messages: [{ role: 'user', content: user }],
          },
          { signal, timeout: 20_000, maxRetries: 1 },
        )
        if (message.stop_reason === 'refusal') return { ok: false, error: 'refused' }
        if (message.stop_reason === 'max_tokens') return { ok: false, error: 'invalid_output' }
        const text = message.content
          .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
          .map((b) => b.text)
          .join('')
        return { ok: true, value: text }
      } catch (error) {
        const kind = classify(error)
        logFailure('claude', kind, error instanceof Anthropic.APIError ? error.status : undefined)
        return { ok: false, error: kind }
      }
    },
  }
}
