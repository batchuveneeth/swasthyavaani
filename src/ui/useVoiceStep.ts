import { useEffect, useRef } from 'react'
import type { Conversation, ConversationState } from '../speech/conversation'

/** What the prescription screens need to hold a spoken conversation. */
export interface RxVoice extends ConversationState {
  /** null until we know whether this device has a voice for the language. */
  convo: Conversation | null
  canSpeak: boolean
  micAvailable: boolean
}

/** Speaks `sentences` and listens whenever `key` changes. A null key means silence (e.g. while typing). */
export function useVoiceStep(voice: RxVoice, key: string | null, sentences: string[], onText: (text: string) => boolean, listen = true) {
  const latest = useRef({ sentences, onText })
  useEffect(() => {
    latest.current = { sentences, onText }
  })
  const { convo } = voice
  useEffect(() => {
    if (!convo) return
    if (key === null) {
      convo.stop()
      return
    }
    convo.ask({ sentences: latest.current.sentences, listen, onText: (text) => latest.current.onText(text) })
  }, [convo, key, listen])
}
