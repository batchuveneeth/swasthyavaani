import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLang } from '../../app/LangContext'
import { isFixedText } from '../../i18n/strings'
import { loadClientSettings, loadStoreConsent } from '../../prescription/schedulerClient'
import { PrescriptionWorkspace } from '../../ui/PrescriptionWorkspace'
import { VoiceController, createSpeechAdapter, type SpeechLang } from '../../speech'
import { Conversation, IDLE, type ConversationState } from '../../speech/conversation'
import type { RxVoice } from '../../ui/useVoiceStep'

export function PrescriptionRoute() {
  const { lang } = useLang()
  const location = useLocation()
  const initialDemo = Boolean((location.state as { loadSample?: boolean } | null)?.loadSample)

  // Meal times and voice speed: the built-in defaults (the Settings screen was removed).
  const [settings] = useState(() => loadClientSettings())
  // Prescription details go to the cloud voice only after the person agrees; until then this device reads them.
  const [controller] = useState(() => new VoiceController(createSpeechAdapter((text) => isFixedText(text) || loadStoreConsent())))
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null)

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

  const canSpeak = voiceAvailable === true
  const [convoState, setConvoState] = useState<ConversationState>(IDLE)
  const convo = useMemo(
    () => (voiceAvailable === null ? null : new Conversation(controller, lang, canSpeak, setConvoState)),
    [controller, lang, canSpeak, voiceAvailable],
  )
  // Leaving the page or changing language must silence the app and release the mic
  useEffect(() => () => convo?.stop(), [convo])
  useEffect(() => () => controller.release(), [controller])

  const voice: RxVoice = { ...convoState, convo, canSpeak, micAvailable: controller.recognitionSupported }

  return (
    <PrescriptionWorkspace
      // Starting the sample from the Demo panel while already on this page begins a fresh run
      key={initialDemo ? location.key : 'live'}
      lang={lang}
      settings={settings}
      initialDemo={initialDemo}
      voice={voice}
    />
  )
}
