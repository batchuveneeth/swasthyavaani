/** BCP-47 tags used for recognition and synthesis. */
export type SpeechLang = 'te-IN' | 'en-IN'

/** Raw error names from the browser (e.g. 'no-speech', 'not-allowed', 'network'). */
export type RecognitionErrorKind = string

export interface RecognitionCallbacks {
  onInterim(text: string): void
  /** confidence is null when the browser does not report a meaningful value. */
  onFinal(text: string, confidence: number | null): void
  onError(kind: RecognitionErrorKind): void
  onEnd(): void
}

/**
 * Thin boundary around browser speech APIs, so the app logic and tests never touch
 * SpeechRecognition / speechSynthesis directly (see DECISIONS D-011).
 */
export interface SpeechAdapter {
  readonly recognitionSupported: boolean
  startRecognition(lang: SpeechLang, callbacks: RecognitionCallbacks): void
  stopRecognition(): void
  /** Resolves when the sentence has been spoken, failed, or there is no suitable voice. Never rejects. */
  speak(sentence: string, lang: SpeechLang): Promise<void>
  cancelSpeech(): void
  /** Whether a voice for this language exists (waits briefly for voices to load). */
  hasVoice(lang: SpeechLang): Promise<boolean>
}
