import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSpeechAdapter } from './webSpeech'

describe('server voice first, device voice as the safety net', () => {
  const original = window.speechSynthesis
  const deviceSpeak = vi.fn((u: SpeechSynthesisUtterance) => {
    u.onstart?.(new Event('start') as SpeechSynthesisEvent)
    u.onend?.(new Event('end') as SpeechSynthesisEvent)
  })
  let voiceStatus = 200
  const asked: string[] = []

  beforeEach(() => {
    voiceStatus = 200
    asked.length = 0
    deviceSpeak.mockClear()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} })
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'te-IN', localService: true }],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        speak: deviceSpeak,
        cancel: vi.fn(),
      },
    })
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/health') return Response.json({ flags: { server_tts_enabled: true, server_tts_preferred: true } })
      asked.push((JSON.parse(String(init?.body)) as { text: string }).text)
      return new Response(voiceStatus === 200 ? new Uint8Array([1, 2]) : null, { status: voiceStatus })
    }))
    vi.stubGlobal('Audio', class {
      onended: (() => void) | null = null
      play() {
        queueMicrotask(() => this.onended?.())
        return Promise.resolve()
      }
      pause() {}
    })
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: original, configurable: true })
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('uses the server voice, and asks for each sentence only once', async () => {
    const a = new WebSpeechAdapter()
    expect(await a.speak('ఒకటి', 'te-IN')).toBe('spoken')
    a.prepare('రెండు', 'te-IN')
    expect(await a.speak('రెండు', 'te-IN')).toBe('spoken')
    expect(await a.speak('ఒకటి', 'te-IN')).toBe('spoken')
    expect(asked).toEqual(['ఒకటి', 'రెండు'])
    expect(deviceSpeak).not.toHaveBeenCalled()
  })

  it('lets the device speak when the server voice fails, without retrying every sentence', async () => {
    voiceStatus = 503
    const a = new WebSpeechAdapter()
    expect(await a.speak('ఒకటి', 'te-IN')).toBe('spoken')
    expect(await a.speak('రెండు', 'te-IN')).toBe('spoken')
    expect(deviceSpeak).toHaveBeenCalledTimes(2)
    expect(asked).toEqual(['ఒకటి'])
  })

  it('keeps private sentences on the device', async () => {
    const a = new WebSpeechAdapter(() => false)
    expect(await a.speak('Dr. Ramesh', 'te-IN')).toBe('spoken')
    a.prepare('Dolo', 'te-IN')
    expect(asked).toEqual([])
    expect(deviceSpeak).toHaveBeenCalledOnce()
  })

  it('stays silent when cancelled while the audio is loading', async () => {
    const a = new WebSpeechAdapter()
    const said = a.speak('ఒకటి', 'te-IN')
    a.cancelSpeech()
    expect(await said).toBe('skipped')
    expect(deviceSpeak).not.toHaveBeenCalled()
  })
})
