import type { RecognitionCallbacks, SpeakResult, SpeechAdapter, SpeechLang } from './types'

export type FakeResult =
  | { final: string; confidence?: number }
  | { interim: string }
  | { error: string }
  | { silence: true }

export interface FakeSpeechConfig {
  supported?: boolean
  voice?: boolean
  /** Simulate the browser refusing to speak (autoplay policy). */
  blockSpeech?: boolean
  /** Consumed one per startRecognition call. When empty, recognition waits until stopped. */
  results?: FakeResult[]
}

/**
 * Scriptable speech adapter for unit and end-to-end tests. Only selectable in non-production
 * builds (see speech/index.ts); never used in normal operation.
 */
export class FakeSpeechAdapter implements SpeechAdapter {
  readonly log: string[] = []
  readonly recognitionSupported: boolean
  private readonly voice: boolean
  private readonly blockSpeech: boolean
  private readonly results: FakeResult[]

  constructor(config: FakeSpeechConfig = {}) {
    this.recognitionSupported = config.supported ?? true
    this.voice = config.voice ?? false
    this.blockSpeech = config.blockSpeech ?? false
    this.results = [...(config.results ?? [])]
  }

  startRecognition(lang: SpeechLang, cb: RecognitionCallbacks): void {
    this.log.push(`start:${lang}`)
    cb.onStart?.()
    const next = this.results.shift()
    if (!next) return
    setTimeout(() => {
      if ('final' in next) {
        cb.onInterim(next.final)
        cb.onFinal(next.final, next.confidence ?? null)
      } else if ('interim' in next) {
        cb.onInterim(next.interim)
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

  async speak(sentence: string): Promise<SpeakResult> {
    this.log.push(`speak:${sentence}`)
    if (this.blockSpeech) return 'blocked'
    if (!this.voice) return 'skipped'
    await new Promise((resolve) => setTimeout(resolve, 0))
    return 'spoken'
  }

  cancelSpeech(): void {
    this.log.push('cancel')
  }

  async hasVoice(): Promise<boolean> {
    return this.voice
  }
}
