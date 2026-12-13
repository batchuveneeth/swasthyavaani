import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLang } from '../../app/LangContext'
import { loadClientSettings } from '../../prescription/schedulerClient'
import { PrescriptionWorkspace } from '../../ui/PrescriptionWorkspace'
import { VoiceController, createSpeechAdapter, type SpeechLang } from '../../speech'
import type { SpeakOptions } from '../../speech/types'

export function PrescriptionRoute() {
  const { lang } = useLang()
  const location = useLocation()
  const initialDemo = Boolean((location.state as { loadSample?: boolean } | null)?.loadSample)

  // Meal times and voice speed: the built-in defaults (the Settings screen was removed).
  const [settings] = useState(() => loadClientSettings())
  const [controller] = useState(() => new VoiceController(createSpeechAdapter()))
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const speakSeq = useRef(0)
  const listenSeq = useRef(0)

  const speechLang: SpeechLang = lang === 'te' ? 'te-IN' : 'en-IN'

  useEffect(() => {
    let alive = true
    const check = () => {
      void controller.hasVoice(speechLang).then((v) => {
        if (alive) setVoiceAvailable(v)
      })
    }
    check()
    const unsub = controller.subscribeVoices(check)
    return () => {
      alive = false
      unsub()
    }
  }, [controller, speechLang])

  const onSpeakSentences = useCallback(
    async (sentences: string[], options?: SpeakOptions) => {
      if (!voiceAvailable) return
      const id = ++speakSeq.current
      setSpeaking(true)
      const res = await controller.say(sentences, speechLang, options)
      if (id === speakSeq.current) setSpeaking(false)
      if (res.blocked) {
        // Browser blocked autoplay; user can tap read-aloud again.
      }
    },
    [controller, speechLang, voiceAvailable],
  )

  const onStop = useCallback(() => {
    speakSeq.current++
    controller.cancelSpeech()
    setSpeaking(false)
  }, [controller])

  const onListenOnce = useCallback(async (): Promise<string | null> => {
    if (!controller.recognitionSupported) return null
    const seq = ++listenSeq.current
    const outcome = await controller.listen(speechLang, () => {})
    if (seq !== listenSeq.current) return null
    if (outcome.kind === 'final') return outcome.text
    return null
  }, [controller, speechLang])

  const canReadAloud = voiceAvailable === true

  return (
    <PrescriptionWorkspace
      // Starting the sample from the Demo panel while already on this page begins a fresh run
      key={initialDemo ? location.key : 'live'}
      lang={lang}
      settings={settings}
      initialDemo={initialDemo}
      canReadAloud={canReadAloud}
      voiceAvailable={voiceAvailable === true}
      speaking={speaking}
      onSpeakSentences={onSpeakSentences}
      onStop={onStop}
      onListenOnce={onListenOnce}
    />
  )
}