import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSpeechAdapter } from './webSpeech'

/** A browser that silently drops the first `drops` sentences. */
function fakeSynth(drops: number) {
  let left = drops
  return {
    paused: false,
    speaking: false,
    getVoices: () => [{ lang: 'te-IN', name: 'Telugu', localService: true } as SpeechSynthesisVoice],
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    cancel: vi.fn(),
    resume: vi.fn(),
    speak: vi.fn((u: SpeechSynthesisUtterance) => {
      if (left-- > 0) return
      u.onstart?.(new Event('start') as SpeechSynthesisEvent)
      setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 100)
    }),
  }
}

describe('a sentence the browser drops', () => {
  const original = window.speechSynthesis
  const use = (s: ReturnType<typeof fakeSynth>) => Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true })

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: original, configurable: true })
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('is spoken on a second try', async () => {
    const s = fakeSynth(1)
    use(s)
    const result = new WebSpeechAdapter().speak('నమస్కారం', 'te-IN')
    await vi.advanceTimersByTimeAsync(2500)
    await expect(result).resolves.toBe('spoken')
    expect(s.speak).toHaveBeenCalledTimes(2)
  })

  it('is reported when the second try fails too', async () => {
    use(fakeSynth(9))
    const result = new WebSpeechAdapter().speak('నమస్కారం', 'te-IN')
    await vi.advanceTimersByTimeAsync(5000)
    await expect(result).resolves.toBe('blocked')
  })

  it('is not tried again after the user moves on', async () => {
    const s = fakeSynth(9)
    use(s)
    const adapter = new WebSpeechAdapter()
    const result = adapter.speak('నమస్కారం', 'te-IN')
    await vi.advanceTimersByTimeAsync(10) // the sentence has been handed to the browser
    adapter.cancelSpeech()
    await vi.advanceTimersByTimeAsync(5000)
    await expect(result).resolves.toBe('skipped')
    expect(s.speak).toHaveBeenCalledTimes(1)
  })
})
