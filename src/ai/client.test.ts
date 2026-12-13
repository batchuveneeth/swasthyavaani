import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchAiStatus, requestAssessment, requestUnderstanding, type AssessRequest } from './client'

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(impl))
}
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

afterEach(() => vi.unstubAllGlobals())

const assessReq: AssessRequest = { transcript: 'జ్వరం', patient: 'elderly', symptoms: ['fever'], answers: { duration: 'over3' }, rules_tier: 'urgent', lang: 'te' }

describe('AI client', () => {
  it('reports AI on only when the backend says it is enabled', async () => {
    let url = ''
    mockFetch((u) => {
      url = u
      return json({ enabled: true, provider: 'gemini', model: 'm' })
    })
    expect(await fetchAiStatus()).toBe(true)
    expect(url).toBe('/api/triage/status')
    mockFetch(() => json({ enabled: false }))
    expect(await fetchAiStatus()).toBe(false)
    mockFetch(() => json({}, 404))
    expect(await fetchAiStatus()).toBe(false)
    mockFetch(() => Promise.reject(new TypeError('offline')))
    expect(await fetchAiStatus()).toBe(false)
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
    mockFetch(() => json({ detail: { error: 'ai_disabled' } }, 503))
    expect(await requestUnderstanding({ transcript: 'x', patient: null })).toBeNull()
    expect(await requestAssessment(assessReq)).toBeNull()
    mockFetch(() => json('garbage'))
    expect(await requestUnderstanding({ transcript: 'x', patient: null })).toBeNull()
    expect(await requestAssessment(assessReq)).toBeNull()
    mockFetch(() => Promise.reject(new DOMException('aborted', 'AbortError')))
    expect(await requestAssessment(assessReq)).toBeNull()
  })

  it('accepts the AI pathway and only safe guidance text', async () => {
    mockFetch(() => json({ tier: 'urgent', message: 'ఈరోజే PHCలో డాక్టర్‌ను కలవండి.' }))
    expect(await requestAssessment(assessReq)).toEqual({ tier: 'urgent', message: 'ఈరోజే PHCలో డాక్టర్‌ను కలవండి.' })
    mockFetch(() => json({ tier: 'urgent', message: 'You have dengue.' }))
    expect(await requestAssessment(assessReq)).toEqual({ tier: 'urgent', message: null })
    mockFetch(() => json({ tier: 'emergency', message: 'Go to hospital.' }))
    expect(await requestAssessment(assessReq)).toEqual({ tier: 'emergency', message: null })
    mockFetch(() => json({ tier: 'mild', message: 'x' }))
    expect(await requestAssessment(assessReq)).toBeNull()
  })
})
