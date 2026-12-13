/** BCP-47 tags used for recognition and synthesis. */
export type SpeechLang = 'te-IN' | 'en-IN'

/** Raw error names from the browser (e.g. 'no-speech', 'not-allowed', 'network'). */
export type RecognitionErrorKind = string

export interface RecognitionCallbacks {
  /** The microphone is actually capturing (after any permission prompt). */
  onStart?(): void
  onInterim(text: string): void
  /** confidence is null when the browser does not report a meaningful value. */
  onFinal(text: string, confidence: number | null): void
  onError(kind: RecognitionErrorKind): void
  onEnd(): void
}

/**
 * 'spoken'  – finished normally
 * 'skipped' – no matching voice, empty text, or cancelled/interrupted
 * 'blocked' – the browser refused to speak (e.g. Chrome before the first user tap)
 */
export type SpeakResult = 'spoken' | 'skipped' | 'blocked'

export interface SpeakOptions {
  rate?: number
}

/**
 * Thin boundary around browser speech APIs, so the app logic and tests never touch
 * SpeechRecognition / speechSynthesis directly (see DECISIONS D-011).
 */
export interface SpeechAdapter {
  readonly recognitionSupported: boolean
  startRecognition(lang: SpeechLang, callbacks: RecognitionCallbacks): void
  stopRecognition(): void
  /** Never rejects. */
  speak(sentence: string, lang: SpeechLang, options?: SpeakOptions): Promise<SpeakResult>
  /** Fetches a sentence that will be spoken next, so there is no pause before it. */
  prepare?(sentence: string, lang: SpeechLang): void
  cancelSpeech(): void
  pauseSpeech?(): void
  resumeSpeech?(): void
  /** Whether a voice for this language exists (waits briefly for voices to load). */
  hasVoice(lang: SpeechLang): Promise<boolean>
  /** Notifies when the browser's voice list changes (voices can load late). Returns an unsubscribe. */
  subscribeVoices?(onChange: () => void): () => void
}
