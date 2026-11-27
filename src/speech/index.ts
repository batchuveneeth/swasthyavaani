import { FakeSpeechAdapter, type FakeSpeechConfig } from './fake'
import type { SpeechAdapter } from './types'
import { WebSpeechAdapter } from './webSpeech'

declare global {
  interface Window {
    /** Set only by automated tests (Playwright) before the app loads. */
    __SV_FAKE_SPEECH__?: FakeSpeechConfig
  }
}

export function createSpeechAdapter(): SpeechAdapter {
  const fake = typeof window !== 'undefined' ? window.__SV_FAKE_SPEECH__ : undefined
  return fake ? new FakeSpeechAdapter(fake) : new WebSpeechAdapter()
}

export { VoiceController, type ListenOutcome } from './controller'
export type { SpeechLang } from './types'
