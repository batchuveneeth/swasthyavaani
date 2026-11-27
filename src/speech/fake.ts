import type { RecognitionCallbacks, SpeechAdapter, SpeechLang } from './types'

export type FakeResult =
  | { final: string; confidence?: number }
  | { error: string }
  | { silence: true }

export interface FakeSpeechConfig {
  supported?: boolean
  voice?: boolean
  /** Consumed one per startRecognition call. When empty, recognition waits until stopped. */
  results?: FakeResult[]
}

/**
 * Scriptable speech adapter for unit and end-to-end tests. Selected only when a test sets
 * `window.__SV_FAKE_SPEECH__` before the app loads; never used in normal operation.
 */
export class FakeSpeechAdapter implements SpeechAdapter {
  readonly log: string[] = []
  readonly recognitionSupported: boolean
  private readonly voice: boolean
  private readonly results: FakeResult[]

  constructor(config: FakeSpeechConfig = {}) {
    this.recognitionSupported = config.supported ?? true
    this.voice = config.voice ?? false
    this.results = [...(config.results ?? [])]
  }

  startRecognition(lang: SpeechLang, cb: RecognitionCallbacks): void {
    this.log.push(`start:${lang}`)
    const next = this.results.shift()
    if (!next) return
    setTimeout(() => {
      if ('final' in next) {
        cb.onInterim(next.final)
        cb.onFinal(next.final, next.confidence ?? null)
      } else if ('error' in next) {
        cb.onError(next.error)
      } else {
        cb.onError('no-speech')
      }
      cb.onEnd()
    }, 0)
  }

  stopRecognition(): void {
    this.log.push('stop')
  }

  async speak(sentence: string): Promise<void> {
    this.log.push(`speak:${sentence}`)
    if (this.voice) await new Promise((resolve) => setTimeout(resolve, 0))
  }

  cancelSpeech(): void {
    this.log.push('cancel')
  }

  async hasVoice(): Promise<boolean> {
    return this.voice
  }
}
