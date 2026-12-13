import { FakeSpeechAdapter, type FakeSpeechConfig } from './fake'
import type { SpeechAdapter } from './types'
import { WebSpeechAdapter } from './webSpeech'

declare global {
  interface Window {
    /** Set only by automated tests (Playwright) before the app loads. */
    __SV_FAKE_SPEECH__?: FakeSpeechConfig
  }
}

/** The test hook only exists in dev and in the e2e build (`vite build --mode e2e`), never in production. */
const TEST_HOOK_ENABLED = import.meta.env.MODE !== 'production'

export function createSpeechAdapter(maySendToServer?: (sentence: string) => boolean): SpeechAdapter {
  const fake = TEST_HOOK_ENABLED && typeof window !== 'undefined' ? window.__SV_FAKE_SPEECH__ : undefined
  return fake ? new FakeSpeechAdapter(fake) : new WebSpeechAdapter(maySendToServer)
}

export { VoiceController, type ListenOutcome, type SayResult } from './controller'
export type { SpeechLang } from './types'
