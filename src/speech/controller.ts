import type { RecognitionCallbacks, RecognitionErrorKind, SpeakOptions, SpeechAdapter, SpeechLang } from './types'

export type ListenErrorNotice = 'noise' | 'permissionDenied' | 'network' | 'unsupported' | 'recognitionError'

export type ListenOutcome =
  | { kind: 'final'; text: string; confidence: number | null }
  | { kind: 'silence' }
  | { kind: 'error'; notice: ListenErrorNotice }
  | { kind: 'cancelled' }

export interface SayResult {
  /** All sentences were handled without being interrupted. */
  finished: boolean
  /** The browser refused to speak (needs a user tap first). */
  blocked: boolean
}

export const DEFAULT_SILENCE_MS = 6000
/** Time allowed for the mic to actually start (permission prompt) before reporting a mic problem. */
export const DEFAULT_STARTUP_MS = 15000
/** The speaker needs a moment after the mic closes (and the other way round), or words are clipped. */
export const MIC_TO_SPEECH_MS = 350
export const SPEECH_TO_MIC_MS = 250

function mapError(kind: RecognitionErrorKind): ListenOutcome {
  switch (kind) {
    case 'no-speech':
      return { kind: 'silence' }
    case 'no-match':
      return { kind: 'error', notice: 'noise' }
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
      console.warn('[SwasthyaVaani] speech recognition error:', kind)
      return { kind: 'error', notice: 'recognitionError' }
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
 * The browser has one speaker and one mic, so only one controller is active at a time: when a screen
 * starts to speak or listen, the previous screen's controller is silenced.
 */
export class VoiceController {
  private static active: VoiceController | null = null
  private static micClosedAt = -Infinity
  speaking = false
  listening = false
  private speechToken = 0
  private listenSeq = 0
  private pending: PendingListen | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private spokenAt = -Infinity

  constructor(
    private readonly adapter: SpeechAdapter,
    private readonly silenceMs: number = DEFAULT_SILENCE_MS,
    private readonly startupMs: number = DEFAULT_STARTUP_MS,
  ) {}

  get recognitionSupported(): boolean {
    return this.adapter.recognitionSupported
  }

  hasVoice(lang: SpeechLang): Promise<boolean> {
    return this.adapter.hasVoice(lang)
  }

  subscribeVoices(onChange: () => void): () => void {
    return this.adapter.subscribeVoices?.(onChange) ?? (() => {})
  }

  /** Silences this controller: call when its screen goes away. */
  release(): void {
    this.stopListening()
    this.cancelSpeech()
    if (VoiceController.active === this) VoiceController.active = null
  }

  private takeOver(): void {
    if (VoiceController.active !== this) VoiceController.active?.release()
    VoiceController.active = this
  }

  /** Speaks sentences in order. Stops early if interrupted or if the browser blocks speech. */
  async say(sentences: readonly string[], lang: SpeechLang, options?: SpeakOptions): Promise<SayResult> {
    this.takeOver()
    this.stopListening()
    const token = ++this.speechToken
    this.adapter.cancelSpeech()
    this.speaking = true
    try {
      const wait = VoiceController.micClosedAt + MIC_TO_SPEECH_MS - Date.now()
      if (wait > 0 && sentences.length > 0) await new Promise((resolve) => setTimeout(resolve, wait))
      for (const [i, sentence] of sentences.entries()) {
        if (token !== this.speechToken) return { finished: false, blocked: false }
        const next = sentences[i + 1]
        const speaking = this.adapter.speak(sentence, lang, options)
        if (next) this.adapter.prepare?.(next, lang)
        const result = await speaking
        if (result === 'blocked') return { finished: false, blocked: token === this.speechToken }
        if (result === 'spoken') this.spokenAt = Date.now()
      }
      return { finished: token === this.speechToken, blocked: false }
    } finally {
      if (token === this.speechToken) this.speaking = false
    }
  }

  pauseSpeech(): void {
    this.adapter.pauseSpeech?.()
  }

  resumeSpeech(): void {
    this.adapter.resumeSpeech?.()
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
    this.takeOver()
    this.cancelSpeech()
    this.stopListening()
    const wait = this.spokenAt + SPEECH_TO_MIC_MS - Date.now()

    return new Promise<ListenOutcome>((resolve) => {
      const id = ++this.listenSeq
      this.pending = { id, resolve }
      this.listening = true
      let lastInterim = ''
      const finish = (outcome: ListenOutcome) => this.settle(id, outcome)
      const arm = (ms: number, outcome: ListenOutcome) => {
        this.clearTimer()
        this.timer = setTimeout(() => {
          this.adapter.stopRecognition()
          finish(outcome)
        }, ms)
      }
      const armSilence = () => arm(this.silenceMs, { kind: 'silence' })
      // Until the mic really starts (permission prompt), wait longer; then count silence.
      arm(this.startupMs, { kind: 'error', notice: 'permissionDenied' })
      const callbacks: RecognitionCallbacks = {
        onStart: () => {
          if (this.pending?.id === id) armSilence()
        },
        onInterim: (text) => {
          if (this.pending?.id !== id) return
          lastInterim = text
          armSilence()
          onInterim(text)
        },
        onFinal: (text, confidence) => {
          const trimmed = text.trim()
          finish(trimmed ? { kind: 'final', text: trimmed, confidence } : { kind: 'error', notice: 'noise' })
        },
        onError: (kind) => finish(mapError(kind)),
        // Ended without a final result: keep what was heard instead of calling it silence.
        onEnd: () => finish(lastInterim.trim() ? { kind: 'final', text: lastInterim.trim(), confidence: null } : { kind: 'silence' }),
      }
      const start = () => {
        if (this.pending?.id === id) this.adapter.startRecognition(lang, callbacks)
      }
      if (wait > 0) setTimeout(start, wait)
      else start()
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
    VoiceController.micClosedAt = Date.now()
    this.clearTimer()
    resolve(outcome)
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }
}
