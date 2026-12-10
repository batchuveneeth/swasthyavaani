import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { demoById } from './domain/demo'
import { MAX_FAILURES_BEFORE_GRID, flowReducer, initialFlowState, type Step } from './domain/flow'
import type { DemoId, Lang, SymptomId, TriageResult } from './domain/types'
import { AUDIO_BLOCKED, NOTICES, t } from './i18n/strings'
import {
  intentToFlowEvent,
  resolveTextOrVoiceIntent,
  type AppArea,
  type InputMode,
  type InputSource,
  type UserIntent,
} from './input/intents'
import { VoiceController, createSpeechAdapter, type ListenOutcome, type SpeechLang } from './speech'
import type { SpeakOptions } from './speech/types'
import { loadClientSettings, saveClientSettings, type ClientSettings } from './prescription/schedulerClient'
import { createSessionRecord, deleteAllData, removeSession, saveConsent, saveSession, storedConsent } from './storage/history'
import { DemoPanel, Header, InputModeBar, Notice, StepTextCommandBar } from './ui/components'
import { PrescriptionWorkspace } from './ui/PrescriptionWorkspace'
import { promptSentences } from './ui/prompts'
import {
  ClarifyScreen,
  ConfirmScreen,
  DescribeScreen,
  FollowupScreen,
  ResultScreen,
  WelcomeScreen,
  WhoScreen,
  type VoiceProps,
} from './ui/screens'

/** Steps where listening restarts automatically after the prompt. The result screen listens only on a mic tap. */
const VOICE_STEPS: ReadonlySet<Step> = new Set(['welcome', 'who', 'describe', 'confirm', 'clarify', 'followup'])
const LOW_CONFIDENCE = 0.6

export default function App() {
  const [area, setArea] = useState<AppArea>('triage')
  const [state, dispatch] = useReducer(flowReducer, initialFlowState)
  const [lang, setLang] = useState<Lang>('te')
  const [controller] = useState(() => new VoiceController(createSpeechAdapter()))
  const [inputMode, setInputMode] = useState<InputMode>(() => (controller.recognitionSupported ? 'voice' : 'tap'))
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const speakSeq = useRef(0)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [draft, setDraft] = useState('')
  const [stepText, setStepText] = useState('')
  const [micUnlocked, setMicUnlocked] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [rxDemoSignal, setRxDemoSignal] = useState(0)
  const [hasSavedData, setHasSavedData] = useState(() => storedConsent())
  const [clientSettings, setClientSettings] = useState<ClientSettings>(() => loadClientSettings())
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const focusBeforeDemo = useRef<HTMLElement | null>(null)
  const silenceCount = useRef(0)
  const listenSeq = useRef(0)
  const savedResult = useRef<TriageResult | null>(null)
  const savedRecordId = useRef<string | null>(null)

  const speechLang: SpeechLang = lang === 'te' ? 'te-IN' : 'en-IN'
  const recognitionSupported = controller.recognitionSupported

  // Latest values for async speech callbacks (avoids stale closures). Declared first so it runs first.
  const latest = useRef({ area, state, lang, speechLang, inputMode, micUnlocked, micBlocked, demoOpen, voiceAvailable })
  useEffect(() => {
    latest.current = { area, state, lang, speechLang, inputMode, micUnlocked, micBlocked, demoOpen, voiceAvailable }
  })

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Is there a voice for this language? Re-check when the browser's voice list changes (it can load late).
  useEffect(() => {
    let alive = true
    const check = () => {
      void controller.hasVoice(speechLang).then((v) => {
        if (alive) setVoiceAvailable(v)
      })
    }
    check()
    const unsubscribe = controller.subscribeVoices(check)
    return () => {
      alive = false
      unsubscribe()
    }
  }, [controller, speechLang])

  const shouldAutoListen = useCallback((): boolean => {
    const { area: a, state: s, inputMode: mode, micUnlocked: unlocked, micBlocked: blocked, demoOpen: demo } = latest.current
    if (a !== 'triage' || mode !== 'voice') return false
    if (!unlocked || blocked || demo || !controller.recognitionSupported) return false
    if (!VOICE_STEPS.has(s.step)) return false
    if (s.step === 'describe' && s.failures >= MAX_FAILURES_BEFORE_GRID) return false
    return true
  }, [controller])

  const handleOutcome = useRef<(o: ListenOutcome) => void>(() => {})

  const listenOnce = useCallback(async () => {
    const seq = ++listenSeq.current
    setInterim('')
    setListening(true)
    const outcome = await controller.listen(latest.current.speechLang, setInterim)
    if (seq !== listenSeq.current) return // superseded by a newer listen
    setListening(false)
    handleOutcome.current(outcome)
  }, [controller])

  /** Speak, then (if appropriate) listen again. Shows a "tap to hear" control if the browser blocks audio. */
  const sayThenListen = useCallback(
    async (sentences: string[], listenAfter: boolean, options?: SpeakOptions) => {
      const { speechLang: sl, voiceAvailable: va } = latest.current
      const toSay = va ? sentences : []
      const id = ++speakSeq.current
      if (toSay.length > 0) setSpeaking(true) // drives Vaani's speaking animation
      const res = await controller.say(toSay, sl, options)
      if (id === speakSeq.current) setSpeaking(false)
      if (res.blocked) {
        setAudioBlocked(true)
        return
      }
      setAudioBlocked(false)
      if (res.finished && listenAfter && shouldAutoListen()) void listenOnce()
    },
    [controller, shouldAutoListen, listenOnce],
  )

  const stopVoice = useCallback(() => {
    listenSeq.current++
    speakSeq.current++
    setListening(false)
    setSpeaking(false)
    controller.stopListening()
    controller.cancelSpeech()
  }, [controller])

  const listenSingleTranscript = useCallback(async (): Promise<string | null> => {
    stopVoice()
    setListening(true)
    const outcome = await controller.listen(latest.current.speechLang, setInterim)
    setListening(false)
    return outcome.kind === 'final' ? outcome.text : null
  }, [controller, stopVoice])

  const reask = useCallback(() => {
    dispatch({ type: 'NOTICE', notice: 'reask' })
    void sayThenListen([NOTICES.reask[latest.current.lang]], true)
  }, [sayThenListen])

  const giveConsent = useCallback((granted: boolean) => {
    dispatch({ type: 'CONSENT', granted })
    if (granted) {
      const saved = saveConsent()
      setHasSavedData(saved.ok)
      if (!saved.ok) dispatch({ type: 'NOTICE', notice: 'storageFailed' })
    }
  }, [])

  const onRestart = useCallback(() => {
    stopVoice()
    setDraft('')
    setStepText('')
    setInterim('')
    silenceCount.current = 0
    savedResult.current = null
    savedRecordId.current = null
    dispatch({ type: 'RESTART' })
  }, [stopVoice])

  const onMisheard = useCallback(() => {
    // The emergency came from misheard speech: don't keep it as a real session
    if (savedRecordId.current) removeSession(savedRecordId.current)
    savedRecordId.current = null
    savedResult.current = null
    dispatch({ type: 'BACK_TO_DESCRIBE' })
  }, [])

  /** Unified intent dispatcher used identically by voice, text, and tap. */
  const dispatchIntent = useCallback(
    (intent: UserIntent, source: InputSource) => {
      if (source !== 'voice') stopVoice()
      setStepText('')
      if (intent.type === 'CONSENT') {
        giveConsent(intent.granted)
        return
      }
      if (intent.type === 'REPLAY_GUIDANCE') {
        void sayThenListen(promptSentences(latest.current.state, latest.current.lang), false)
        return
      }
      if (intent.type === 'RESTART') {
        onRestart()
        return
      }
      if (intent.type === 'MISHEARD') {
        onMisheard()
        return
      }
      const event = intentToFlowEvent(intent)
      if (event) dispatch(event)
    },
    [giveConsent, onMisheard, onRestart, sayThenListen, stopVoice],
  )

  const handleFinal = useCallback(
    (text: string, confidence: number | null) => {
      const { state: s, lang: l } = latest.current
      const lowConfidence = confidence !== null && confidence < LOW_CONFIDENCE
      if (s.step === 'describe') {
        setDraft(text)
        if (lowConfidence) {
          dispatch({ type: 'NOTICE', notice: 'lowConfidence' })
          void sayThenListen([NOTICES.lowConfidence[l]], false)
        } else {
          dispatchIntent({ type: 'DESCRIBE_SYMPTOMS', text }, 'voice')
        }
        return
      }
      if (lowConfidence) return reask()
      const intent = resolveTextOrVoiceIntent(s.step, s.question, text)
      if (intent) {
        dispatchIntent(intent, 'voice')
      } else if (s.step === 'result') {
        dispatch({ type: 'NOTICE', notice: 'replayHint' })
      } else {
        reask()
      }
    },
    [dispatchIntent, reask, sayThenListen],
  )

  useEffect(() => {
    handleOutcome.current = (outcome: ListenOutcome) => {
      const { lang: l } = latest.current
      switch (outcome.kind) {
        case 'cancelled':
          return
        case 'final':
          silenceCount.current = 0
          handleFinal(outcome.text, outcome.confidence)
          return
        case 'silence':
          silenceCount.current += 1
          if (silenceCount.current === 1) {
            dispatch({ type: 'NOTICE', notice: 'silence' })
            void sayThenListen([NOTICES.silence[l]], true)
          } else {
            // Second silence in a row: stop listening and point to the tap options
            silenceCount.current = 0
            dispatch({ type: 'FAILURE', notice: 'tapOptions' })
            dispatch({ type: 'SHOW_GRID' })
            void sayThenListen([NOTICES.tapOptions[l]], false)
          }
          return
        case 'error':
          // Only a blocked/missing mic or an unsupported browser stops automatic listening;
          // network blips and noise keep the mic available for another tap.
          if (outcome.notice === 'permissionDenied' || outcome.notice === 'unsupported') setMicBlocked(true)
          dispatch({ type: 'FAILURE', notice: outcome.notice })
          void sayThenListen([NOTICES[outcome.notice][l]], false)
          return
      }
    }
  }, [handleFinal, sayThenListen])

  // Speak the prompt whenever the screen, question or language changes; then maybe listen.
  const confirmKey = state.step === 'confirm' ? state.symptoms.join(',') : ''
  useEffect(() => {
    if (area !== 'triage' || voiceAvailable === null) return
    void sayThenListen(promptSentences(latest.current.state, lang), true)
  }, [area, state.step, state.question, confirmKey, lang, voiceAvailable, sayThenListen])

  // Speak "not understood" (the screen does not change, so the prompt effect does not run).
  useEffect(() => {
    if (area === 'triage' && state.notice === 'notUnderstood') {
      void sayThenListen([NOTICES.notUnderstood[latest.current.lang]], true)
    }
  }, [area, state.notice, state.failures, sayThenListen])

  // Save a completed session once, only with consent.
  useEffect(() => {
    if (state.step !== 'result' || !state.result || savedResult.current === state.result) return
    savedResult.current = state.result
    const record = createSessionRecord(state, lang)
    if (!record) return
    const res = saveSession(record, state.consent)
    if (res.saved) savedRecordId.current = record.id
    if (!res.ok) dispatch({ type: 'NOTICE', notice: 'storageFailed' })
  }, [state, lang])

  // ---- user actions ----
  const onMic = () => {
    if (listening) {
      controller.stopListening()
      return
    }
    setInputMode('voice')
    setMicUnlocked(true)
    setMicBlocked(false)
    silenceCount.current = 0
    void listenOnce()
  }

  const onChangeInputMode = (mode: InputMode) => {
    if (mode !== 'voice') stopVoice()
    setInputMode(mode)
    if (mode === 'text' && state.step === 'describe') {
      requestAnimationFrame(() => textareaRef.current?.focus())
    }
  }

  const onSubmitDraft = () => {
    dispatchIntent({ type: 'DESCRIBE_SYMPTOMS', text: draft.trim() }, 'text')
  }

  const onSubmitStepText = () => {
    const intent = resolveTextOrVoiceIntent(state.step, state.question, stepText)
    if (intent) dispatchIntent(intent, 'text')
    else reask()
  }

  const onKeyboard = () => {
    stopVoice()
    textareaRef.current?.focus()
  }

  const onRetry = () => {
    setInputMode('voice')
    setMicUnlocked(true)
    setMicBlocked(false)
    silenceCount.current = 0
    void listenOnce()
  }

  const onTapSymptom = (symptom: SymptomId) => {
    setDraft('')
    dispatchIntent({ type: 'TAP_SYMPTOM', symptom }, 'tap')
  }

  const onOpenDemo = () => {
    focusBeforeDemo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    stopVoice()
    setDemoOpen(true)
  }

  const onCloseDemo = () => {
    setDemoOpen(false)
    requestAnimationFrame(() => focusBeforeDemo.current?.focus())
  }

  const onPickDemo = (id: DemoId) => {
    stopVoice()
    setArea('triage')
    setDemoOpen(false)
    setDraft(demoById(id).transcript)
    savedResult.current = null
    savedRecordId.current = null
    dispatch({ type: 'LOAD_DEMO', scenario: id })
  }

  const onPickRxDemo = () => {
    stopVoice()
    setDemoOpen(false)
    setArea('prescription')
    setRxDemoSignal((n) => n + 1)
  }

  const onDelete = () => {
    const res = deleteAllData()
    if (res.ok) {
      setHasSavedData(false)
      savedRecordId.current = null
      dispatch({ type: 'REVOKE_CONSENT' })
    }
    dispatch({ type: 'NOTICE', notice: res.ok ? 'deleted' : 'deleteFailed' })
  }

  const onToggleLang = () => {
    stopVoice()
    setVoiceAvailable(null) // re-checked for the new language before anything is spoken
    setLang((l) => (l === 'te' ? 'en' : 'te'))
  }

  const onListenNow = () => {
    setAudioBlocked(false)
    void sayThenListen(promptSentences(state, lang), true)
  }

  const onSelectArea = (nextArea: AppArea) => {
    stopVoice()
    setArea(nextArea)
  }

  const onDeleteEverything = () => {
    onDelete()
    void fetch('/api/privacy/all', { method: 'DELETE' }).catch(() => undefined)
  }

  const updateSettings = (next: ClientSettings) => {
    setClientSettings(next)
    saveClientSettings(next)
  }

  const voice: VoiceProps = { available: recognitionSupported, listening, speaking, interim, onMic }
  const showGrid = state.showGrid || !recognitionSupported || micBlocked || inputMode === 'tap'
  // Explain on screen why the mic is missing.
  const notice = state.notice ?? (!recognitionSupported && state.step === 'describe' ? 'unsupported' : null)

  const appClasses = [
    'app',
    `text-${clientSettings.text_size}`,
    clientSettings.high_contrast ? 'high-contrast' : '',
    clientSettings.reduced_motion ? 'reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={appClasses} lang={lang}>
      <div className="app-body" inert={demoOpen}>
        <Header
          lang={lang}
          step={state.step}
          area={area}
          onSelectArea={onSelectArea}
          onToggleLang={onToggleLang}
          onOpenDemo={onOpenDemo}
        />
        <main className="main">
          {voiceAvailable === false && (
            <p className="voice-note" data-testid="voice-missing">
              <VolumeX size={16} aria-hidden="true" /> {t(lang, 'voiceMissing')}
            </p>
          )}
          {audioBlocked && voiceAvailable && (
            <div className="notice notice-info audio-blocked" role="status" data-testid="audio-blocked">
              <span>{AUDIO_BLOCKED[lang]}</span>
              <button type="button" className="pill-btn pill-primary" onClick={onListenNow}>
                <Volume2 size={18} aria-hidden="true" /> {t(lang, 'listenNow')}
              </button>
            </div>
          )}
          {area === 'prescription' ? (
            <PrescriptionWorkspace
              key={rxDemoSignal}
              lang={lang}
              settings={clientSettings}
              initialDemo={rxDemoSignal > 0}
              onUpdateSettings={updateSettings}
              onToggleLang={onToggleLang}
              onDeleteEverything={onDeleteEverything}
              canReadAloud={voiceAvailable === true}
              voiceAvailable={recognitionSupported}
              speaking={speaking}
              onSpeakSentences={(sentences, options) => void sayThenListen(sentences, false, options)}
              onPause={() => controller.pauseSpeech()}
              onResume={() => controller.resumeSpeech()}
              onListenOnce={listenSingleTranscript}
            />
          ) : (
            <>
              <Notice notice={notice} lang={lang} onRetry={recognitionSupported ? onRetry : undefined} />
              {state.step === 'welcome' && (
                <WelcomeScreen
                  lang={lang}
                  voice={voice}
                  onConsent={(granted) => dispatchIntent({ type: 'CONSENT', granted }, 'tap')}
                  onOpenDemo={onOpenDemo}
                />
              )}
              {state.step === 'who' && (
                <WhoScreen
                  lang={lang}
                  voice={voice}
                  onPatient={(patient) => dispatchIntent({ type: 'SELECT_PATIENT', patient }, 'tap')}
                />
              )}
              {state.step === 'describe' && (
                <DescribeScreen
                  lang={lang}
                  voice={voice}
                  draft={draft}
                  showGrid={showGrid}
                  textareaRef={textareaRef}
                  onDraftChange={setDraft}
                  onSubmit={onSubmitDraft}
                  onKeyboard={onKeyboard}
                  onTypingStart={() => controller.stopListening()}
                  onTapSymptom={onTapSymptom}
                />
              )}
              {state.step === 'confirm' && (
                <ConfirmScreen
                  lang={lang}
                  voice={voice}
                  state={state}
                  onConfirm={(ok) => dispatchIntent({ type: 'CONFIRM', ok }, 'tap')}
                  onRemove={(symptom) => dispatchIntent({ type: 'REMOVE_SYMPTOM', symptom }, 'tap')}
                  onSayAgain={() => {
                    dispatchIntent({ type: 'CONFIRM', ok: false }, 'tap')
                    setInputMode('voice')
                    setMicUnlocked(true)
                  }}
                  onEdit={() => {
                    dispatchIntent({ type: 'CONFIRM', ok: false }, 'text')
                    setInputMode('text')
                  }}
                />
              )}
              {state.step === 'clarify' && (
                <ClarifyScreen
                  lang={lang}
                  voice={voice}
                  onClarify={(symptom) => dispatchIntent({ type: 'CLARIFY_PAIN', symptom }, 'tap')}
                />
              )}
              {state.step === 'followup' && state.question && (
                // key: remount per question so focus moves to the new question for screen readers
                <FollowupScreen
                  key={state.question}
                  lang={lang}
                  voice={voice}
                  question={state.question}
                  onAnswer={(event) => dispatchIntent({ type: 'ANSWER_FOLLOWUP', event }, 'tap')}
                />
              )}
              {state.step === 'result' && (
                <ResultScreen
                  lang={lang}
                  state={state}
                  voice={voice}
                  canReplay={voiceAvailable === true}
                  canDelete={hasSavedData}
                  onReplay={() => dispatchIntent({ type: 'REPLAY_GUIDANCE' }, 'tap')}
                  onRestart={() => dispatchIntent({ type: 'RESTART' }, 'tap')}
                  onDelete={onDelete}
                  onMisheard={() => dispatchIntent({ type: 'MISHEARD' }, 'tap')}
                />
              )}
              <InputModeBar
                lang={lang}
                mode={inputMode}
                voiceAvailable={recognitionSupported}
                onChangeMode={onChangeInputMode}
                onReadAloud={() => void sayThenListen(promptSentences(state, lang), false)}
                canReadAloud={voiceAvailable === true}
              />
              {inputMode === 'text' && state.step !== 'describe' && (
                <StepTextCommandBar lang={lang} value={stepText} onChange={setStepText} onSubmit={onSubmitStepText} />
              )}
            </>
          )}
        </main>
      </div>
      <DemoPanel lang={lang} open={demoOpen} onPick={onPickDemo} onPickRxDemo={onPickRxDemo} onClose={onCloseDemo} />
    </div>
  )
}
