import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchAiStatus, requestExplanation, requestUnderstanding } from './client'

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(impl))
}
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

afterEach(() => vi.unstubAllGlobals())

const explainReq = { tier: 'emergency' as const, reasons: [{ id: 'emergency.symptom' as const, symptom: 'chest_pain' as const }], symptoms: ['chest_pain' as const], patient: null, lang: 'te' as const }

describe('AI client', () => {
  it('reports AI on only when the server says so', async () => {
    mockFetch(() => json({ ai: true, model: 'm' }))
    expect(await fetchAiStatus()).toBe('unknown')
    mockFetch(() => json({ ai: true, provider: 'gemini' }))
    expect(await fetchAiStatus()).toBe('gemini')
    mockFetch(() => json({ ai: true, provider: 'claude' }))
    expect(await fetchAiStatus()).toBe('claude')
    mockFetch(() => json({ ai: false }))
    expect(await fetchAiStatus()).toBeNull()
    mockFetch(() => json({}, 404))
    expect(await fetchAiStatus()).toBeNull()
    mockFetch(() => Promise.reject(new TypeError('offline')))
    expect(await fetchAiStatus()).toBeNull()
  })

  it('posts the transcript and validates the reply', async () => {
    let sent: unknown
    mockFetch((_url, init) => {
      sent = JSON.parse(String(init?.body))
      return json({ symptoms: ['chest_pain', 'nonsense'], duration: 'today' })
    })
    expect(await requestUnderstanding({ transcript: 'x', patient: 'self' })).toEqual({ symptoms: ['chest_pain'], duration: 'today' })
    expect(sent).toEqual({ transcript: 'x', patient: 'self' })
  })

  it('returns null on server errors, bad replies and network failures', async () => {
    mockFetch(() => json({ error: 'ai_disabled' }, 503))
    expect(await requestUnderstanding({ transcript: 'x', patient: null })).toBeNull()
    mockFetch(() => json('garbage'))
    expect(await requestUnderstanding({ transcript: 'x', patient: null })).toBeNull()
    mockFetch(() => Promise.reject(new DOMException('aborted', 'AbortError')))
    expect(await requestUnderstanding({ transcript: 'x', patient: null })).toBeNull()
  })

  it('shows only explanations that pass the safety check', async () => {
    mockFetch(() => json({ text: 'ఛాతీ నొప్పి ప్రమాద సూచన కావచ్చు. వెంటనే 108కి కాల్ చేయండి.' }))
    expect(await requestExplanation(explainReq)).toBe('ఛాతీ నొప్పి ప్రమాద సూచన కావచ్చు. వెంటనే 108కి కాల్ చేయండి.')
    mockFetch(() => json({ text: 'You have a heart attack.' }))
    expect(await requestExplanation(explainReq)).toBeNull()
    mockFetch(() => json({ nope: 1 }))
    expect(await requestExplanation(explainReq)).toBeNull()
  })
})
