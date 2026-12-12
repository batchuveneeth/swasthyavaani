import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import {
  loadClientSettings,
  type ClientSettings,
} from '../../prescription/schedulerClient'
import { PrescriptionWorkspace } from '../../ui/PrescriptionWorkspace'
import { VoiceController, createSpeechAdapter, type SpeechLang } from '../../speech'
import type { SpeakOptions } from '../../speech/types'
import { pullSettingsFromBackend, pushSettingsToBackend } from './settingsSync'

export function PrescriptionRoute() {
  const { lang, toggleLang } = useLang()
  const { setTextSize, setHighContrast, setReducedMotion } = usePrefs()
  const location = useLocation()
  const initialDemo = Boolean((location.state as { loadSample?: boolean } | null)?.loadSample)

  const [settings, setSettings] = useState<ClientSettings>(() => loadClientSettings())
  const [controller] = useState(() => new VoiceController(createSpeechAdapter()))
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const speakSeq = useRef(0)
  const listenSeq = useRef(0)

  const speechLang: SpeechLang = lang === 'te' ? 'te-IN' : 'en-IN'

  useEffect(() => {
    let alive = true
    void pullSettingsFromBackend().then((remote) => {
      if (!alive || !remote) return
      setSettings(remote)
      setTextSize(remote.text_size === 'normal' ? 'standard' : remote.text_size)
      setHighContrast(remote.high_contrast)
      setReducedMotion(remote.reduced_motion)
    })
    return () => {
      alive = false
    }
  }, [setTextSize, setHighContrast, setReducedMotion])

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

  const onPause = useCallback(() => {
    speakSeq.current++
    controller.cancelSpeech()
    setSpeaking(false)
  }, [controller])

  const onResume = useCallback(() => {
    // Resume is handled by re-invoking read-aloud from child components.
  }, [])

  const onListenOnce = useCallback(async (): Promise<string | null> => {
    if (!controller.recognitionSupported) return null
    const seq = ++listenSeq.current
    const outcome = await controller.listen(speechLang, () => {})
    if (seq !== listenSeq.current) return null
    if (outcome.kind === 'final') return outcome.text
    return null
  }, [controller, speechLang])

  const onUpdateSettings = useCallback(
    (next: ClientSettings) => {
      setSettings(next)
      setTextSize(next.text_size === 'normal' ? 'standard' : next.text_size)
      setHighContrast(next.high_contrast)
      setReducedMotion(next.reduced_motion)
      void pushSettingsToBackend(next, lang)
    },
    [lang, setTextSize, setHighContrast, setReducedMotion],
  )

  const onDeleteEverything = useCallback(() => {
    void fetch('/api/privacy/all', { method: 'DELETE' }).catch(() => undefined)
  }, [])

  const canReadAloud = voiceAvailable === true

  return (
    <PrescriptionWorkspace
      lang={lang}
      settings={settings}
      initialDemo={initialDemo}
      onUpdateSettings={onUpdateSettings}
      onToggleLang={toggleLang}
      onDeleteEverything={onDeleteEverything}
      canReadAloud={canReadAloud}
      voiceAvailable={voiceAvailable === true}
      speaking={speaking}
      onSpeakSentences={onSpeakSentences}
      onPause={onPause}
      onResume={onResume}
      onListenOnce={onListenOnce}
    />
  )
}