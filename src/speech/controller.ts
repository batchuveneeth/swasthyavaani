import type { RecognitionErrorKind, SpeechAdapter, SpeechLang } from './types'

export type ListenErrorNotice = 'noise' | 'permissionDenied' | 'network' | 'unsupported'

export type ListenOutcome =
  | { kind: 'final'; text: string; confidence: number | null }
  | { kind: 'silence' }
  | { kind: 'error'; notice: ListenErrorNotice }
  | { kind: 'cancelled' }

export const DEFAULT_SILENCE_MS = 6000

function mapError(kind: RecognitionErrorKind): ListenOutcome {
  switch (kind) {
    case 'no-speech':
      return { kind: 'silence' }
    case 'not-allowed':
    case 'service-not-allowed':
    case 'audio-capture':
      return { kind: 'error', notice: 'permissionDenied' }
    case 'network':
      return { kind: 'error', notice: 'network' }
    case 'language-not-supported':
      return { kind: 'error', notice: 'unsupported' }
    case 'aborted':
      return { kind: 'cancelled' }
    default:
      return { kind: 'error', notice: 'noise' }
  }
}

interface PendingListen {
  id: number
  resolve: (outcome: ListenOutcome) => void
}

/**
 * Turn-taking and failure handling on top of a SpeechAdapter.
 * Guarantees: recognition is stopped before any speech starts, speech is cancelled before
 * listening starts, and every listen resolves exactly once (final / silence / error / cancelled).
 */
export class VoiceController {
  speaking = false
  listening = false
  private speechToken = 0
  private listenSeq = 0
  private pending: PendingListen | null = null
  private silenceTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly adapter: SpeechAdapter,
    private readonly silenceMs: number = DEFAULT_SILENCE_MS,
  ) {}

  get recognitionSupported(): boolean {
    return this.adapter.recognitionSupported
  }

  hasVoice(lang: SpeechLang): Promise<boolean> {
    return this.adapter.hasVoice(lang)
  }

  /** Speaks sentences in order. Returns false if interrupted by newer speech or by listening. */
  async say(sentences: readonly string[], lang: SpeechLang): Promise<boolean> {
    this.stopListening()
    const token = ++this.speechToken
    this.adapter.cancelSpeech()
    this.speaking = true
    try {
      for (const sentence of sentences) {
        if (token !== this.speechToken) return false
        await this.adapter.speak(sentence, lang)
      }
      return token === this.speechToken
    } finally {
      if (token === this.speechToken) this.speaking = false
    }
  }

  cancelSpeech(): void {
    this.speechToken++
    this.adapter.cancelSpeech()
    this.speaking = false
  }

  listen(lang: SpeechLang, onInterim: (text: string) => void): Promise<ListenOutcome> {
    if (!this.adapter.recognitionSupported) {
      return Promise.resolve({ kind: 'error', notice: 'unsupported' })
    }
    this.cancelSpeech()
    this.stopListening()

    return new Promise<ListenOutcome>((resolve) => {
      const id = ++this.listenSeq
      this.pending = { id, resolve }
      this.listening = true
      const finish = (outcome: ListenOutcome) => this.settle(id, outcome)
      const armSilenceTimer = () => {
        this.clearTimer()
        this.silenceTimer = setTimeout(() => {
          this.adapter.stopRecognition()
          finish({ kind: 'silence' })
        }, this.silenceMs)
      }
      armSilenceTimer()
      this.adapter.startRecognition(lang, {
        onInterim: (text) => {
          if (this.pending?.id !== id) return
          armSilenceTimer()
          onInterim(text)
        },
        onFinal: (text, confidence) => {
          const trimmed = text.trim()
          finish(trimmed ? { kind: 'final', text: trimmed, confidence } : { kind: 'error', notice: 'noise' })
        },
        onError: (kind) => finish(mapError(kind)),
        onEnd: () => finish({ kind: 'silence' }),
      })
    })
  }

  /** Stops recognition; a pending listen resolves as 'cancelled'. */
  stopListening(): void {
    if (!this.pending) return
    const { id } = this.pending
    this.adapter.stopRecognition()
    this.settle(id, { kind: 'cancelled' })
  }

  private settle(id: number, outcome: ListenOutcome): void {
    if (this.pending?.id !== id) return // already settled (e.g. onEnd after onFinal)
    const { resolve } = this.pending
    this.pending = null
    this.listening = false
    this.clearTimer()
    resolve(outcome)
  }

  private clearTimer(): void {
    if (this.silenceTimer !== null) clearTimeout(this.silenceTimer)
    this.silenceTimer = null
  }
}
