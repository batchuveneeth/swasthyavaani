import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebSpeechAdapter } from './webSpeech'

describe('WebSpeechAdapter server TTS fallback', () => {
  const origSpeech = window.speechSynthesis
  const origFetch = globalThis.fetch
  const origAudio = globalThis.Audio
  const origCreateUrl = URL.createObjectURL
  const origRevokeUrl = URL.revokeObjectURL

  afterEach(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: origSpeech, configurable: true })
    globalThis.fetch = origFetch
    globalThis.Audio = origAudio
    URL.createObjectURL = origCreateUrl
    URL.revokeObjectURL = origRevokeUrl
    vi.restoreAllMocks()
  })

  it('uses /api/tts/speak when browser lacks Telugu voice and server TTS is enabled', async () => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'en-IN', name: 'English India' } as SpeechSynthesisVoice],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        speak: vi.fn(),
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
      },
    })

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/health') {
        return new Response(JSON.stringify({ flags: { server_tts_enabled: true } }), { status: 200 })
      }
      if (url === '/api/tts/speak') {
        return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } })
      }
      return new Response(null, { status: 404 })
    })
    globalThis.fetch = fetchMock as typeof fetch
    URL.createObjectURL = vi.fn(() => 'blob:mock-tts')
    URL.revokeObjectURL = vi.fn()

    class MockAudio {
      playbackRate = 1
      src = ''
      paused = false
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(url?: string) {
        this.src = url ?? ''
      }
      async play(): Promise<void> {
        queueMicrotask(() => this.onended?.())
      }
      pause(): void {
        this.paused = true
      }
    }
    globalThis.Audio = MockAudio as unknown as typeof Audio

    const adapter = new WebSpeechAdapter()
    await expect(adapter.hasVoice('te-IN')).resolves.toBe(true)
    await expect(adapter.speak('నమస్కారం', 'te-IN', { rate: 0.9 })).resolves.toBe('spoken')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tts/speak',
      expect.objectContaining({
        method: 'POST',
      }),
    )
  })

  it('reports blocked when browser autoplay blocks server TTS audio playback', async () => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'en-IN', name: 'English India' } as SpeechSynthesisVoice],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        speak: vi.fn(),
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
      },
    })

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/health') {
        return new Response(JSON.stringify({ flags: { server_tts_enabled: true } }), { status: 200 })
      }
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
    }) as typeof fetch
    URL.createObjectURL = vi.fn(() => 'blob:mock-tts')
    URL.revokeObjectURL = vi.fn()

    class BlockedAudio {
      playbackRate = 1
      src = ''
      paused = false
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(url?: string) {
        this.src = url ?? ''
      }
      async play(): Promise<void> {
        throw new DOMException('Not allowed', 'NotAllowedError')
      }
      pause(): void {
        this.paused = true
      }
    }
    globalThis.Audio = BlockedAudio as unknown as typeof Audio

    const adapter = new WebSpeechAdapter()
    await expect(adapter.speak('నమస్కారం', 'te-IN')).resolves.toBe('blocked')
  })
})
