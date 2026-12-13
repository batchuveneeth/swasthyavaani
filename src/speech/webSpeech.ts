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
/** A sentence that has not started by now was dropped by the browser (common after audio devices change). */
const START_MS = { local: 1500, remote: 4000 }
const RETRY_PAUSE_MS = 200
/** How long to wait for the server's voice before the device speaks instead. */
const SERVER_VOICE_MS = 7000
const HEALTH_MS = 2000
/** After a failure, use the device voice for this long, so people do not wait before every sentence. */
const SERVER_PAUSE_MS = 60_000
const AUDIO_CACHE_SIZE = 60

interface ServerVoice {
  available: boolean
  preferred: boolean
}
const NO_SERVER_VOICE: ServerVoice = { available: false, preferred: false }

/** Real adapter over SpeechRecognition / webkitSpeechRecognition, speechSynthesis, and optional server TTS fallback. */
export class WebSpeechAdapter implements SpeechAdapter {
  readonly recognitionSupported = recognitionCtor() !== undefined
  private recognition: BrowserRecognition | null = null
  private serverVoice: ServerVoice | null = null
  private serverVoicePromise: Promise<ServerVoice> | null = null
  private serverRetryAt = 0
  private readonly audioCache = new Map<string, Promise<Blob | null>>()
  private currentAudio: HTMLAudioElement | null = null
  private finishAudio: ((res: SpeakResult) => void) | null = null
  /** Kept here because Chrome forgets an utterance nobody holds on to, and then never reports its end. */
  private utterance: SpeechSynthesisUtterance | null = null
  private finishUtterance: ((res: SpeakResult) => void) | null = null
  private speechGen = 0
  private readonly maySendToServer: (sentence: string) => boolean

  /** maySendToServer: false keeps a sentence on the device (for example, medicine details without consent). */
  constructor(maySendToServer: (sentence: string) => boolean = () => true) {
    this.maySendToServer = maySendToServer
  }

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
    const exact = all.filter((v) => norm(v) === wanted)
    // A voice on the device starts faster and needs no internet
    return exact.find((v) => v.localService) ?? exact[0] ?? all.find((v) => norm(v).startsWith(prefix))
  }

  /** Whether the server can speak, and whether its voice should be used before the device's own. */
  private async checkServerTts(): Promise<ServerVoice> {
    if (this.serverVoice) return this.serverVoice
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || !synth()) return NO_SERVER_VOICE
    this.serverVoicePromise ??= fetch('/api/health', { signal: AbortSignal.timeout(HEALTH_MS) })
      .then((res) => (res.ok ? (res.json() as Promise<{ flags?: Record<string, unknown> }>) : null))
      .then((data) => {
        if (!data) return NO_SERVER_VOICE
        this.serverVoice = {
          available: data.flags?.server_tts_enabled === true,
          preferred: data.flags?.server_tts_preferred === true,
        }
        return this.serverVoice
      })
      .catch(() => NO_SERVER_VOICE)
      .finally(() => {
        this.serverVoicePromise = null
      })
    return this.serverVoicePromise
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
    return (await this.checkServerTts()).available
  }

  subscribeVoices(onChange: () => void): () => void {
    const s = synth()
    if (!s) return () => {}
    s.addEventListener('voiceschanged', onChange)
    return () => s.removeEventListener('voiceschanged', onChange)
  }

  /** Speaks; if the browser silently drops the sentence, resets it and tries once more, then reports 'blocked'. */
  private async speakViaBrowser(
    s: SpeechSynthesis,
    voice: SpeechSynthesisVoice,
    sentence: string,
    lang: SpeechLang,
    options?: SpeakOptions,
  ): Promise<SpeakResult> {
    const gen = this.speechGen
    const first = await this.utter(s, voice, sentence, lang, options)
    if (first !== 'not-started') return first
    if (gen !== this.speechGen) return 'skipped'
    await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS))
    if (gen !== this.speechGen) return 'skipped'
    const second = await this.utter(s, voice, sentence, lang, options)
    if (second !== 'not-started') return second
    console.warn('[SwasthyaVaani] the browser did not start speaking after two tries')
    return 'blocked'
  }

  private utter(
    s: SpeechSynthesis,
    voice: SpeechSynthesisVoice,
    sentence: string,
    lang: SpeechLang,
    options?: SpeakOptions,
  ): Promise<SpeakResult | 'not-started'> {
    return new Promise((resolve) => {
      let settled = false
      const u = new SpeechSynthesisUtterance(sentence)
      const done = (res: SpeakResult | 'not-started') => {
        if (settled) return
        settled = true
        clearTimeout(safety)
        clearTimeout(startGuard)
        if (this.utterance === u) {
          this.utterance = null
          this.finishUtterance = null
        }
        resolve(res)
      }
      this.utterance = u
      this.finishUtterance = done
      u.lang = lang
      u.voice = voice
      u.rate = options?.rate ?? 0.9

      const unactivated =
        typeof navigator !== 'undefined' &&
        'userActivation' in navigator &&
        navigator.userActivation !== undefined &&
        !navigator.userActivation.hasBeenActive

      // Chrome may silently drop speech, before the first tap or when its audio is stuck, without any error.
      const startGuard = setTimeout(
        () => {
          done(unactivated ? 'blocked' : 'not-started')
          s.cancel()
        },
        unactivated ? AUTOPLAY_START_MS : voice.localService === false ? START_MS.remote : START_MS.local,
      )

      // Safety net: some Chrome versions never fire 'end'. Cancel so it can't talk over the mic later.
      const safety = setTimeout(() => {
        s.cancel()
        done('skipped')
      }, 8000 + sentence.length * 120)

      u.onstart = () => clearTimeout(startGuard)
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
      if (s.paused) s.resume() // a paused queue stays silent for ever
      s.speak(u)
    })
  }

  /** Audio for a sentence from the server, or null on any failure. Kept so repeats are instant and free. */
  private serverAudio(sentence: string, lang: SpeechLang): Promise<Blob | null> {
    const key = `${lang}:${sentence}`
    const cached = this.audioCache.get(key)
    if (cached) return cached
    const request = fetch('/api/tts/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: sentence, lang: lang.startsWith('te') ? 'te' : 'en' }),
      signal: AbortSignal.timeout(SERVER_VOICE_MS),
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => (blob && blob.size > 0 ? blob : null))
      .catch(() => null)
      .then((blob) => {
        if (!blob) this.audioCache.delete(key)
        return blob
      })
    this.audioCache.set(key, request)
    const oldest = this.audioCache.keys().next().value
    if (this.audioCache.size > AUDIO_CACHE_SIZE && oldest !== undefined) this.audioCache.delete(oldest)
    return request
  }

  private async speakViaServer(sentence: string, lang: SpeechLang, options?: SpeakOptions): Promise<SpeakResult | 'failed'> {
    this.stopServerAudio()
    const gen = this.speechGen
    const blob = await this.serverAudio(sentence, lang)
    if (gen !== this.speechGen) return 'skipped'
    if (!blob) {
      console.warn('[SwasthyaVaani] server voice failed; using the device voice for a while')
      this.serverRetryAt = Date.now() + SERVER_PAUSE_MS
      return 'failed'
    }
    const blobUrl = URL.createObjectURL(blob)
    const audio = new Audio(blobUrl)
    audio.playbackRate = options?.rate ?? 0.9
    this.currentAudio = audio
    return new Promise((resolve) => {
      let settled = false
      const finish = (outcome: SpeakResult | 'failed') => {
        if (settled) return
        settled = true
        if (this.finishAudio === finish) this.finishAudio = null
        if (this.currentAudio === audio) this.currentAudio = null
        audio.onended = null
        audio.onerror = null
        URL.revokeObjectURL(blobUrl)
        resolve(outcome)
      }
      this.finishAudio = finish
      audio.onended = () => finish('spoken')
      audio.onerror = () => finish('failed')
      void audio.play().catch((err: unknown) => {
        finish(err instanceof DOMException && err.name === 'NotAllowedError' ? 'blocked' : 'failed')
      })
    })
  }

  private stopServerAudio(): void {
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

  private serverReady(sentence: string): boolean {
    return Date.now() >= this.serverRetryAt && this.maySendToServer(sentence)
  }

  prepare(sentence: string, lang: SpeechLang): void {
    if (this.serverVoice?.preferred && this.serverReady(sentence)) void this.serverAudio(sentence, lang)
  }

  async speak(sentence: string, lang: SpeechLang, options?: SpeakOptions): Promise<SpeakResult> {
    if (!sentence.trim()) return 'skipped'
    const gen = this.speechGen
    const server = await this.checkServerTts()
    if (gen !== this.speechGen) return 'skipped'
    let triedServer = false
    if (server.preferred && this.serverReady(sentence)) {
      triedServer = true
      const res = await this.speakViaServer(sentence, lang, options)
      if (res !== 'failed') return res
      if (gen !== this.speechGen) return 'skipped'
    }
    const s = synth()
    const voice = this.pickVoice(lang)
    if (s && voice) {
      const res = await this.speakViaBrowser(s, voice, sentence, lang, options)
      if (res === 'spoken' || res === 'blocked') return res
      if (gen !== this.speechGen) return 'skipped'
    }
    if (server.available && !triedServer && this.maySendToServer(sentence)) {
      const res = await this.speakViaServer(sentence, lang, options)
      return res === 'failed' ? 'skipped' : res
    }
    return 'skipped'
  }

  cancelSpeech(): void {
    this.speechGen++
    this.stopServerAudio()
    synth()?.cancel()
    this.finishUtterance?.('skipped')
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
