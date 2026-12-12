import type { RecognitionCallbacks, SpeakOptions, SpeakResult, SpeechAdapter, SpeechLang } from './types'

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
  onstart: (() => void) | null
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

function synth(): SpeechSynthesis | undefined {
  return typeof window !== 'undefined' ? window.speechSynthesis : undefined
}

const VOICE_WAIT_MS = 1500
const AUTOPLAY_START_MS = 650

/** Real adapter over SpeechRecognition / webkitSpeechRecognition, speechSynthesis, and optional server TTS fallback. */
export class WebSpeechAdapter implements SpeechAdapter {
  readonly recognitionSupported = recognitionCtor() !== undefined
  private recognition: BrowserRecognition | null = null
  private serverTtsAvailable: boolean | null = null
  private serverTtsPromise: Promise<boolean> | null = null
  private ttsAbort: AbortController | null = null
  private currentAudio: HTMLAudioElement | null = null
  private finishAudio: ((res: SpeakResult) => void) | null = null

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
    rec.onstart = () => cb.onStart?.()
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
    } catch (err) {
      console.error('[SwasthyaVaani] could not start speech recognition', err)
      cb.onError('start-failed')
    }
  }

  stopRecognition(): void {
    const rec = this.recognition
    this.recognition = null
    if (!rec) return
    try {
      rec.abort()
    } catch {
      // already stopped: nothing to do
    }
  }

  private voices(): SpeechSynthesisVoice[] {
    return synth()?.getVoices() ?? []
  }

  private pickVoice(lang: SpeechLang): SpeechSynthesisVoice | undefined {
    const wanted = lang.toLowerCase()
    const prefix = wanted.slice(0, 2)
    const all = this.voices()
    const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()
    return all.find((v) => norm(v) === wanted) ?? all.find((v) => norm(v).startsWith(prefix))
  }

  private async checkServerTts(): Promise<boolean> {
    if (this.serverTtsAvailable !== null) return this.serverTtsAvailable
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || !synth()) {
      return false
    }
    if (!this.serverTtsPromise) {
      this.serverTtsPromise = fetch('/api/health')
        .then((res) => (res.ok ? (res.json() as Promise<{ flags?: { server_tts_enabled?: boolean } }>) : null))
        .then((data) => {
          const enabled = data?.flags?.server_tts_enabled === true
          this.serverTtsAvailable = enabled
          return enabled
        })
        .catch(() => {
          this.serverTtsPromise = null
          return false
        })
    }
    return this.serverTtsPromise
  }

  async hasVoice(lang: SpeechLang): Promise<boolean> {
    const s = synth()
    if (!s) return false
    if (this.voices().length === 0) {
      // Chrome loads voices asynchronously
      await new Promise<void>((resolve) => {
        const onChange = () => {
          clearTimeout(timer)
          resolve()
        }
        const timer = setTimeout(() => {
          s.removeEventListener('voiceschanged', onChange)
          resolve()
        }, VOICE_WAIT_MS)
        s.addEventListener('voiceschanged', onChange, { once: true })
      })
    }
    if (this.pickVoice(lang) !== undefined) return true
    return this.checkServerTts()
  }

  subscribeVoices(onChange: () => void): () => void {
    const s = synth()
    if (!s) return () => {}
    s.addEventListener('voiceschanged', onChange)
    return () => s.removeEventListener('voiceschanged', onChange)
  }

  private speakViaBrowser(
    s: SpeechSynthesis,
    voice: SpeechSynthesisVoice,
    sentence: string,
    lang: SpeechLang,
    options?: SpeakOptions,
  ): Promise<SpeakResult> {
    return new Promise<SpeakResult>((resolve) => {
      let settled = false
      const done = (res: SpeakResult) => {
        if (settled) return
        settled = true
        clearTimeout(safety)
        clearTimeout(startGuard)
        resolve(res)
      }

      const u = new SpeechSynthesisUtterance(sentence)
      u.lang = lang
      u.voice = voice
      u.rate = options?.rate ?? 0.9

      const unactivated =
        typeof navigator !== 'undefined' &&
        'userActivation' in navigator &&
        navigator.userActivation !== undefined &&
        !navigator.userActivation.hasBeenActive

      // Chrome may silently drop speechSynthesis before a first gesture without firing onerror.
      const startGuard = setTimeout(() => {
        if (unactivated && !s.speaking) {
          s.cancel()
          done('blocked')
        }
      }, AUTOPLAY_START_MS)

      // Safety net: some Chrome versions never fire 'end'. Cancel so it can't talk over the mic later.
      const safety = setTimeout(() => {
        s.cancel()
        done('skipped')
      }, 8000 + sentence.length * 120)

      u.onstart = () => {
        clearTimeout(startGuard)
      }
      u.onend = () => done('spoken')
      u.onerror = (e) => {
        if (e.error === 'not-allowed') {
          done('blocked') // autoplay policy: needs a user tap first
          return
        }
        if (e.error !== 'canceled' && e.error !== 'interrupted') {
          console.warn('[SwasthyaVaani] speech synthesis error:', e.error)
        }
        done('skipped')
      }
      s.speak(u)
    })
  }

  private async speakViaServer(sentence: string, lang: SpeechLang, options?: SpeakOptions): Promise<SpeakResult> {
    this.stopServerAudio()
    const ac = new AbortController()
    this.ttsAbort = ac
    let blobUrl: string | null = null
    try {
      const res = await fetch('/api/tts/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sentence,
          lang: lang.startsWith('te') ? 'te' : 'en',
        }),
        signal: ac.signal,
      })
      if (!res.ok || ac.signal.aborted) return 'skipped'
      const blob = await res.blob()
      if (ac.signal.aborted || blob.size === 0) return 'skipped'
      blobUrl = URL.createObjectURL(blob)
      const audio = new Audio(blobUrl)
      audio.playbackRate = options?.rate ?? 0.9
      this.currentAudio = audio

      return await new Promise<SpeakResult>((resolve) => {
        let settled = false
        const cleanup = (outcome: SpeakResult) => {
          if (settled) return
          settled = true
          this.finishAudio = null
          if (this.currentAudio === audio) this.currentAudio = null
          audio.onended = null
          audio.onerror = null
          if (blobUrl) {
            URL.revokeObjectURL(blobUrl)
            blobUrl = null
          }
          resolve(outcome)
        }
        this.finishAudio = cleanup
        audio.onended = () => cleanup('spoken')
        audio.onerror = () => cleanup('skipped')
        void audio.play().catch((err: unknown) => {
          const name = err instanceof DOMException ? err.name : ''
          cleanup(name === 'NotAllowedError' ? 'blocked' : 'skipped')
        })
      })
    } catch {
      if (blobUrl) URL.revokeObjectURL(blobUrl)
      return 'skipped'
    } finally {
      if (this.ttsAbort === ac) this.ttsAbort = null
    }
  }

  private stopServerAudio(): void {
    if (this.ttsAbort) {
      this.ttsAbort.abort()
      this.ttsAbort = null
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause()
        this.currentAudio.src = ''
      } catch {
        // ignore audio cleanup error
      }
      this.currentAudio = null
    }
    if (this.finishAudio) {
      const finish = this.finishAudio
      this.finishAudio = null
      finish('skipped')
    }
  }

  async speak(sentence: string, lang: SpeechLang, options?: SpeakOptions): Promise<SpeakResult> {
    if (!sentence.trim()) return 'skipped'
    const s = synth()
    const voice = this.pickVoice(lang)
    if (s && voice) {
      const res = await this.speakViaBrowser(s, voice, sentence, lang, options)
      if (res === 'spoken' || res === 'blocked') return res
    }
    if (await this.checkServerTts()) {
      return this.speakViaServer(sentence, lang, options)
    }
    return 'skipped'
  }

  cancelSpeech(): void {
    this.stopServerAudio()
    synth()?.cancel()
  }

  pauseSpeech(): void {
    if (this.currentAudio && !this.currentAudio.paused) {
      this.currentAudio.pause()
    }
    synth()?.pause()
  }

  resumeSpeech(): void {
    if (this.currentAudio && this.currentAudio.paused && this.currentAudio.src) {
      void this.currentAudio.play().catch(() => undefined)
    }
    synth()?.resume()
  }
}
