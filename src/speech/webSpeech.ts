import type { RecognitionCallbacks, SpeechAdapter, SpeechLang } from './types'

/** Minimal typings: SpeechRecognition is not in every TypeScript DOM lib and is prefixed in Chrome/Safari. */
interface RecognitionAlternative {
  transcript: string
  confidence: number
}
interface RecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: RecognitionAlternative
}
interface RecognitionEvent {
  readonly resultIndex: number
  readonly results: { readonly length: number; [index: number]: RecognitionResult }
}
interface RecognitionErrorEvent {
  readonly error: string
}
interface BrowserRecognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionCtor = new () => BrowserRecognition

function recognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

const VOICE_WAIT_MS = 1500

/** Real adapter over SpeechRecognition / webkitSpeechRecognition and speechSynthesis. */
export class WebSpeechAdapter implements SpeechAdapter {
  readonly recognitionSupported = recognitionCtor() !== undefined
  private recognition: BrowserRecognition | null = null

  startRecognition(lang: SpeechLang, cb: RecognitionCallbacks): void {
    const Ctor = recognitionCtor()
    if (!Ctor) {
      cb.onError('language-not-supported')
      return
    }
    this.stopRecognition()
    const rec = new Ctor()
    rec.lang = lang
    rec.interimResults = true
    rec.continuous = false
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      let interim = ''
      let final = ''
      let confidence: number | null = null
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i]
        const alt = result?.[0]
        if (!result || !alt) continue
        if (result.isFinal) {
          final += alt.transcript
          // Chrome reports 0 when it has no real confidence value; treat that as "unknown"
          confidence = alt.confidence > 0 ? alt.confidence : null
        } else {
          interim += alt.transcript
        }
      }
      cb.onInterim((final || interim).trim())
      if (final) cb.onFinal(final, confidence)
    }
    rec.onerror = (e) => cb.onError(e.error)
    rec.onend = () => {
      if (this.recognition === rec) this.recognition = null
      cb.onEnd()
    }
    this.recognition = rec
    try {
      rec.start()
    } catch {
      cb.onError('other')
    }
  }

  stopRecognition(): void {
    const rec = this.recognition
    this.recognition = null
    if (!rec) return
    try {
      rec.abort()
    } catch {
      // already stopped
    }
  }

  private voices(): SpeechSynthesisVoice[] {
    return typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis.getVoices() : []
  }

  private pickVoice(lang: SpeechLang): SpeechSynthesisVoice | undefined {
    const wanted = lang.toLowerCase()
    const prefix = wanted.slice(0, 2)
    const all = this.voices()
    const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()
    return all.find((v) => norm(v) === wanted) ?? all.find((v) => norm(v).startsWith(prefix))
  }

  async hasVoice(lang: SpeechLang): Promise<boolean> {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    if (!synth) return false
    if (this.voices().length === 0) {
      // Chrome loads voices asynchronously
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, VOICE_WAIT_MS)
        synth.addEventListener(
          'voiceschanged',
          () => {
            clearTimeout(timer)
            resolve()
          },
          { once: true },
        )
      })
    }
    return this.pickVoice(lang) !== undefined
  }

  speak(sentence: string, lang: SpeechLang): Promise<void> {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    const voice = this.pickVoice(lang)
    // Never read Telugu with an English voice: without a matching voice, the text is shown only
    if (!synth || !voice || !sentence.trim()) return Promise.resolve()
    return new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(sentence)
      u.lang = lang
      u.voice = voice
      u.rate = 0.9
      // Safety net: some Chrome versions never fire 'end' for long utterances
      const safety = setTimeout(resolve, 8000 + sentence.length * 120)
      const done = () => {
        clearTimeout(safety)
        resolve()
      }
      u.onend = done
      u.onerror = done
      synth.speak(u)
    })
  }

  cancelSpeech(): void {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel()
  }
}
