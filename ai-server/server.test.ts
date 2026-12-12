// @vitest-environment node
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type Anthropic from '@anthropic-ai/sdk'
import { ApiError, type GoogleGenAI } from '@google/genai'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, createRateLimiter } from './app'
import { claudeProvider } from './claude'
import { chooseProvider } from './config'
import { geminiProvider } from './gemini'
import { createAiService, type AiCall, type AiService, type TextProvider } from './service'

const understandReq = { transcript: 'గుండె మీద బరువుగా ఉంది', patient: 'self' as const }
const explainReq = { tier: 'emergency' as const, reasons: [{ id: 'emergency.symptom' as const, symptom: 'chest_pain' as const }], symptoms: ['chest_pain' as const], patient: null, lang: 'en' as const }

// ---------- provider-independent service ----------
function fakeProvider(reply: AiCall<string>, seen: { system: string; user: string; schema: unknown }[] = []): TextProvider {
  return {
    name: 'gemini',
    model: 'fake',
    complete: (system, user, schema) => {
      seen.push({ system, user, schema })
      return Promise.resolve(reply)
    },
  }
}

describe('createAiService', () => {
  it('asks for JSON with the symptom schema and keeps only known symptom IDs', async () => {
    const seen: { system: string; user: string; schema: unknown }[] = []
    const svc = createAiService(fakeProvider({ ok: true, value: '{"symptoms":["chest_pain","made_up"],"duration":"today","severity":"not_mentioned"}' }, seen))
    expect(await svc.understand(understandReq)).toEqual({ ok: true, value: { symptoms: ['chest_pain'], duration: 'today' } })
    expect(seen[0]!.schema).toMatchObject({ type: 'object', required: ['symptoms', 'duration', 'severity'] })
    expect(seen[0]!.user).toContain('<description>')
  })

  it('reports unparseable output and provider failures as failures', async () => {
    expect(await createAiService(fakeProvider({ ok: true, value: 'not json' })).understand(understandReq)).toEqual({ ok: false, error: 'invalid_output' })
    expect(await createAiService(fakeProvider({ ok: true, value: '{"symptoms":"chest_pain"}' })).understand(understandReq)).toEqual({ ok: false, error: 'invalid_output' })
    expect(await createAiService(fakeProvider({ ok: false, error: 'refused' })).understand(understandReq)).toEqual({ ok: false, error: 'refused' })
  })

  it('never sends the user transcript to the explanation call, and asks for plain text', async () => {
    const seen: { system: string; user: string; schema: unknown }[] = []
    await createAiService(fakeProvider({ ok: true, value: 'Chest pain can be a danger sign. Please call 108 now.' }, seen)).explain(explainReq)
    expect(JSON.stringify(seen[0])).not.toContain('గుండె మీద')
    expect(seen[0]!.schema).toBeUndefined()
  })

  it('passes a safe explanation and blocks a diagnosis', async () => {
    expect(await createAiService(fakeProvider({ ok: true, value: 'Chest pain can be a danger sign. Please call 108 now.' })).explain(explainReq)).toEqual({
      ok: true,
      value: 'Chest pain can be a danger sign. Please call 108 now.',
    })
    expect(await createAiService(fakeProvider({ ok: true, value: 'You may be having a heart attack.' })).explain(explainReq)).toEqual({ ok: false, error: 'blocked' })
  })
})

// ---------- Gemini provider (fake GoogleGenAI client) ----------
type GeminiReply = { text?: string; finishReason?: string; blockReason?: string } | Error
function fakeGemini(reply: GeminiReply, seen: unknown[] = []): GoogleGenAI {
  return {
    models: {
      generateContent: (params: unknown) => {
        seen.push(params)
        if (reply instanceof Error) return Promise.reject(reply)
        return Promise.resolve({
          text: reply.text,
          candidates: [{ finishReason: reply.finishReason ?? 'STOP' }],
          promptFeedback: reply.blockReason ? { blockReason: reply.blockReason } : undefined,
        })
      },
    },
  } as unknown as GoogleGenAI
}

describe('geminiProvider', () => {
  it('defaults to gemini-3.5-flash-lite with JSON schema output, minimal thinking and a system instruction', async () => {
    const seen: unknown[] = []
    const res = await geminiProvider(fakeGemini({ text: '{"symptoms":[]}' }, seen)).complete('SYS', 'USER', { type: 'object' })
    expect(res).toEqual({ ok: true, value: '{"symptoms":[]}' })
    const p = seen[0] as { model: string; contents: string; config: Record<string, unknown> }
    expect(p.model).toBe('gemini-3.5-flash-lite')
    expect(p.contents).toBe('USER')
    expect(p.config).toMatchObject({ systemInstruction: 'SYS', responseMimeType: 'application/json', responseJsonSchema: { type: 'object' }, thinkingConfig: { thinkingLevel: 'MINIMAL' } })
  })

  it('sends no schema for plain-text calls', async () => {
    const seen: unknown[] = []
    await geminiProvider(fakeGemini({ text: 'hi' }, seen)).complete('SYS', 'USER', undefined)
    expect((seen[0] as { config: Record<string, unknown> }).config.responseJsonSchema).toBeUndefined()
  })

  it('maps safety blocks, truncation and empty replies to failures', async () => {
    expect(await geminiProvider(fakeGemini({ blockReason: 'SAFETY' })).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'refused' })
    expect(await geminiProvider(fakeGemini({ text: 'x', finishReason: 'SAFETY' })).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'refused' })
    expect(await geminiProvider(fakeGemini({ text: '{', finishReason: 'MAX_TOKENS' })).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'invalid_output' })
    expect(await geminiProvider(fakeGemini({ text: '' })).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'invalid_output' })
  })

  it('maps API errors (free-tier limit, bad key, outage) without throwing', async () => {
    expect(await geminiProvider(fakeGemini(new ApiError({ message: 'quota', status: 429 }))).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'rate_limited' })
    expect(await geminiProvider(fakeGemini(new ApiError({ message: 'key', status: 403 }))).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'auth' })
    expect(await geminiProvider(fakeGemini(new ApiError({ message: 'API key not valid. Please pass a valid API key.', status: 400 }))).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'auth' })
    expect(await geminiProvider(fakeGemini(new ApiError({ message: 'down', status: 503 }))).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'api_error' })
    expect(await geminiProvider(fakeGemini(new Error('boom'))).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'api_error' })
  })
})

// ---------- Claude provider (fake Anthropic client) ----------
type ClaudeReply = { stop_reason: string; text: string } | Error
function fakeClaude(reply: ClaudeReply, seen: unknown[] = []): Anthropic {
  return {
    beta: {
      messages: {
        create: (params: unknown) => {
          seen.push(params)
          if (reply instanceof Error) return Promise.reject(reply)
          return Promise.resolve({ stop_reason: reply.stop_reason, content: [{ type: 'text', text: reply.text }] })
        },
      },
    },
  } as unknown as Anthropic
}

describe('claudeProvider', () => {
  it('defaults to Claude Haiku 5.5 with structured output and no refusal fallback (Haiku has none)', async () => {
    const seen: unknown[] = []
    expect(await claudeProvider(fakeClaude({ stop_reason: 'end_turn', text: '{}' }, seen)).complete('SYS', 'USER', { type: 'object' })).toEqual({ ok: true, value: '{}' })
    const p = seen[0] as { model: string; output_config: { format: { type: string } }; fallbacks?: string }
    expect(p.model).toBe('claude-haiku-5-5')
    expect(p.output_config.format.type).toBe('json_schema')
    expect(p.fallbacks).toBeUndefined()
  })

  it('adds the refusal fallback on models that support it', async () => {
    const seen: unknown[] = []
    await claudeProvider(fakeClaude({ stop_reason: 'end_turn', text: '{}' }, seen), 'claude-opus-5-5').complete('s', 'u', undefined)
    expect((seen[0] as { fallbacks?: string }).fallbacks).toBe('default')
  })

  it('maps refusals, truncation and network errors to failures', async () => {
    expect(await claudeProvider(fakeClaude({ stop_reason: 'refusal', text: '' })).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'refused' })
    expect(await claudeProvider(fakeClaude({ stop_reason: 'max_tokens', text: '{' })).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'invalid_output' })
    expect(await claudeProvider(fakeClaude(new Error('boom'))).complete('s', 'u', undefined)).toEqual({ ok: false, error: 'api_error' })
  })
})

// ---------- provider selection ----------
describe('chooseProvider', () => {
  it('is off with no key, and when forced off', () => {
    expect(chooseProvider({}).provider).toBeNull()
    expect(chooseProvider({ GEMINI_API_KEY: 'g', SWASTHYA_AI: 'off' }).provider).toBeNull()
  })

  it('prefers Gemini when its key is set, even if a Claude key is also set', () => {
    expect(chooseProvider({ GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a' })).toEqual({ provider: 'gemini', model: 'gemini-3.5-flash-lite', key: 'g' })
    expect(chooseProvider({ GOOGLE_API_KEY: 'g' })).toMatchObject({ provider: 'gemini' })
  })

  it('uses Claude Haiku with only a Claude key, or with an ant login profile', () => {
    expect(chooseProvider({ ANTHROPIC_API_KEY: 'a' })).toEqual({ provider: 'claude', model: 'claude-haiku-5-5', key: 'a' })
    expect(chooseProvider({ SWASTHYA_AI: 'on' })).toMatchObject({ provider: 'claude' })
  })

  it('switches with AI_PROVIDER and AI_MODEL, and explains a missing key', () => {
    expect(chooseProvider({ GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a', AI_PROVIDER: 'claude' })).toMatchObject({ provider: 'claude' })
    expect(chooseProvider({ GEMINI_API_KEY: 'g', AI_MODEL: 'gemini-2.5-flash-lite' })).toMatchObject({ model: 'gemini-2.5-flash-lite' })
    expect(chooseProvider({ ANTHROPIC_API_KEY: 'a', ANTHROPIC_MODEL: 'claude-opus-5-5' })).toMatchObject({ model: 'claude-opus-5-5' })
    expect(chooseProvider({ AI_PROVIDER: 'gemini' })).toEqual({ provider: null, reason: 'AI_PROVIDER=gemini but GEMINI_API_KEY is not set' })
    expect(chooseProvider({ AI_PROVIDER: 'gpt' }).provider).toBeNull()
  })
})

// ---------- HTTP API ----------
let server: Server | null = null
afterEach(() => {
  server?.close()
  server = null
})

async function start(service: AiService | null, allow?: (k: string) => boolean): Promise<string> {
  server = createServer(createApp(service, allow))
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

const okService: AiService = {
  provider: 'gemini',
  model: 'test-model',
  understand: () => Promise.resolve({ ok: true, value: { symptoms: ['chest_pain'] } }),
  explain: () => Promise.resolve({ ok: true, value: 'Please call 108 now.' }),
}

const post = (url: string, body: unknown, type = 'application/json') =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) })

describe('HTTP API', () => {
  it('reports AI off and answers 503 when no credential is configured', async () => {
    const base = await start(null)
    expect(await (await fetch(`${base}/ai/health`)).json()).toEqual({ ai: false, provider: null, model: null })
    expect((await post(`${base}/ai/understand`, understandReq)).status).toBe(503)
  })

  it('answers understand and explain requests', async () => {
    const base = await start(okService)
    expect(await (await fetch(`${base}/ai/health`)).json()).toEqual({ ai: true, provider: 'gemini', model: 'test-model' })
    const u = await post(`${base}/ai/understand`, understandReq)
    expect(u.status).toBe(200)
    expect(await u.json()).toEqual({ symptoms: ['chest_pain'] })
    const e = await post(`${base}/ai/explain`, explainReq)
    expect(await e.json()).toEqual({ text: 'Please call 108 now.' })
  })

  it('rejects malformed, oversized and non-JSON bodies', async () => {
    const base = await start(okService)
    expect((await post(`${base}/ai/understand`, { transcript: '' })).status).toBe(400)
    expect((await post(`${base}/ai/understand`, '{oops')).status).toBe(400)
    expect((await post(`${base}/ai/understand`, 'x', 'text/plain')).status).toBe(415)
    expect((await post(`${base}/ai/understand`, { transcript: 'a'.repeat(9000) })).status).toBe(413)
    expect((await post(`${base}/ai/explain`, { ...explainReq, tier: 'mild' })).status).toBe(400)
    expect((await fetch(`${base}/ai/understand`)).status).toBe(405)
    expect((await fetch(`${base}/nope`)).status).toBe(404)
  })

  it('turns an AI failure into a 502 with the failure kind', async () => {
    const base = await start({ ...okService, understand: () => Promise.resolve({ ok: false, error: 'refused' }) })
    const res = await post(`${base}/ai/understand`, understandReq)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'refused' })
  })

  it('rate-limits per client', async () => {
    const base = await start(okService, createRateLimiter(2, 60_000))
    expect((await post(`${base}/ai/understand`, understandReq)).status).toBe(200)
    expect((await post(`${base}/ai/understand`, understandReq)).status).toBe(200)
    expect((await post(`${base}/ai/understand`, understandReq)).status).toBe(429)
  })
})

describe('createRateLimiter', () => {
  it('resets after the window', () => {
    let t = 0
    const allow = createRateLimiter(1, 1000, () => t)
    expect(allow('a')).toBe(true)
    expect(allow('a')).toBe(false)
    expect(allow('b')).toBe(true)
    t = 1000
    expect(allow('a')).toBe(true)
  })
})
