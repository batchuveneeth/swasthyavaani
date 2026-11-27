import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import {
  interpretDuration,
  interpretPainLocation,
  interpretPatient,
  interpretSeverity,
  interpretYesNo,
  isReplayCommand,
} from './domain/answers'
import { demoById } from './domain/demo'
import { MAX_FAILURES_BEFORE_GRID, flowReducer, initialFlowState, type AnswerEvent, type QuestionId, type Step } from './domain/flow'
import type { DemoId, Lang, SymptomId, TriageResult } from './domain/types'
import { NOTICES, t } from './i18n/strings'
import { VoiceController, createSpeechAdapter, type ListenOutcome, type SpeechLang } from './speech'
import { createSessionRecord, deleteAllData, saveConsent, saveSession, storedConsent } from './storage/history'
import { DemoPanel, Header, Notice } from './ui/components'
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
  const [state, dispatch] = useReducer(flowReducer, initialFlowState)
  const [lang, setLang] = useState<Lang>('te')
  const [controller] = useState(() => new VoiceController(createSpeechAdapter()))
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [draft, setDraft] = useState('')
  const [micUnlocked, setMicUnlocked] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [gridForcedAt, setGridForcedAt] = useState<Step | null>(null)
  const [demoOpen, setDemoOpen] = useState(false)
  const [hasSavedData, setHasSavedData] = useState(() => storedConsent())
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const silenceCount = useRef(0)
  const savedResult = useRef<TriageResult | null>(null)

  const speechLang: SpeechLang = lang === 'te' ? 'te-IN' : 'en-IN'
  const recognitionSupported = controller.recognitionSupported

  // Latest values for async speech callbacks (avoids stale closures).
  const latest = useRef({ state, lang, speechLang, micUnlocked, micBlocked, demoOpen })
  useEffect(() => {
    latest.current = { state, lang, speechLang, micUnlocked, micBlocked, demoOpen }
  })

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    let alive = true
    void controller.hasVoice(speechLang).then((v) => {
      if (alive) setVoiceAvailable(v)
    })
    return () => {
      alive = false
    }
  }, [controller, speechLang])

  const shouldAutoListen = useCallback((): boolean => {
    const { state: s, micUnlocked: unlocked, micBlocked: blocked, demoOpen: demo } = latest.current
    if (!unlocked || blocked || demo || !controller.recognitionSupported) return false
    if (!VOICE_STEPS.has(s.step)) return false
    if (s.step === 'describe' && s.failures >= MAX_FAILURES_BEFORE_GRID) return false
    return true
  }, [controller])

  const handleOutcome = useRef<(o: ListenOutcome) => void>(() => {})

  const listenOnce = useCallback(async () => {
    setInterim('')
    setListening(true)
    const outcome = await controller.listen(latest.current.speechLang, setInterim)
    setListening(false)
    handleOutcome.current(outcome)
  }, [controller])

  /** Speak, then (if appropriate) listen again. */
  const sayThenListen = useCallback(
    async (sentences: string[], listenAfter: boolean) => {
      const { speechLang: sl } = latest.current
      const finished = await controller.say(voiceAvailable ? sentences : [], sl)
      if (finished && listenAfter && shouldAutoListen()) void listenOnce()
    },
    [controller, voiceAvailable, shouldAutoListen, listenOnce],
  )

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

  const answerByVoice = useCallback(
    (question: QuestionId | null, text: string) => {
      let event: AnswerEvent | null = null
      if (question === 'breathing' || question === 'chestOrDizzy') {
        const v = interpretYesNo(text)
        if (v) event = { type: 'ANSWER', question, value: v }
      } else if (question === 'duration') {
        const v = interpretDuration(text)
        if (v) event = { type: 'ANSWER', question, value: v }
      } else if (question === 'severity') {
        const v = interpretSeverity(text)
        if (v) event = { type: 'ANSWER', question, value: v }
      }
      if (event) dispatch(event)
      else reask()
    },
    [reask],
  )

  const handleFinal = useCallback(
    (text: string, confidence: number | null) => {
      const s = latest.current.state
      const lowConfidence = confidence !== null && confidence < LOW_CONFIDENCE
      if (s.step === 'describe') {
        setDraft(text)
        if (lowConfidence) dispatch({ type: 'NOTICE', notice: 'lowConfidence' })
        else dispatch({ type: 'TRANSCRIPT', text })
        return
      }
      if (lowConfidence) return reask()
      switch (s.step) {
        case 'welcome': {
          const yn = interpretYesNo(text)
          if (yn === 'yes' || yn === 'no') giveConsent(yn === 'yes')
          else reask()
          return
        }
        case 'who': {
          const patient = interpretPatient(text)
          if (patient) dispatch({ type: 'PATIENT', patient })
          else reask()
          return
        }
        case 'confirm': {
          const yn = interpretYesNo(text)
          if (yn === 'yes' || yn === 'no') dispatch({ type: 'CONFIRM', ok: yn === 'yes' })
          else reask()
          return
        }
        case 'clarify': {
          const location = interpretPainLocation(text)
          if (location) dispatch({ type: 'CLARIFY', symptom: location })
          else reask()
          return
        }
        case 'followup':
          answerByVoice(s.question, text)
          return
        case 'result':
          if (isReplayCommand(text)) void sayThenListen(promptSentences(s, latest.current.lang), false)
          return
      }
    },
    [answerByVoice, giveConsent, reask, sayThenListen],
  )

  useEffect(() => {
    handleOutcome.current = (outcome: ListenOutcome) => {
      const { state: s, lang: l } = latest.current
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
            // Second silence in a row: stop listening and show tap options
            silenceCount.current = 0
            dispatch({ type: 'FAILURE', notice: 'silence' })
            setGridForcedAt(s.step)
          }
          return
        case 'error':
          if (outcome.notice !== 'noise') setMicBlocked(true)
          dispatch({ type: 'FAILURE', notice: outcome.notice })
          void sayThenListen([NOTICES[outcome.notice][l]], false)
          return
      }
    }
  }, [handleFinal, sayThenListen])

  // Speak the prompt whenever the screen, question or language changes; then maybe listen.
  const confirmKey = state.step === 'confirm' ? state.symptoms.join(',') : ''
  useEffect(() => {
    if (voiceAvailable === null) return
    void sayThenListen(promptSentences(latest.current.state, lang), true)
  }, [state.step, state.question, confirmKey, lang, voiceAvailable, sayThenListen])

  // Speak "not understood" (the screen does not change, so the prompt effect does not run).
  useEffect(() => {
    if (state.notice === 'notUnderstood') void sayThenListen([NOTICES.notUnderstood[latest.current.lang]], true)
  }, [state.notice, state.failures, sayThenListen])

  // Save a completed session once, only with consent.
  useEffect(() => {
    if (state.step !== 'result' || !state.result || savedResult.current === state.result) return
    savedResult.current = state.result
    const record = createSessionRecord(state, lang)
    if (!record) return
    const res = saveSession(record, state.consent)
    if (!res.ok) dispatch({ type: 'NOTICE', notice: 'storageFailed' })
  }, [state, lang])

  // ---- user actions ----
  const stopVoice = () => {
    controller.stopListening()
    controller.cancelSpeech()
  }

  const onMic = () => {
    if (listening) {
      controller.stopListening()
      return
    }
    setMicUnlocked(true)
    setMicBlocked(false)
    silenceCount.current = 0
    void listenOnce()
  }

  const onSubmitDraft = () => {
    stopVoice()
    dispatch({ type: 'TRANSCRIPT', text: draft.trim() })
  }

  const onKeyboard = () => {
    controller.stopListening()
    textareaRef.current?.focus()
  }

  const onTapSymptom = (symptom: SymptomId) => {
    stopVoice()
    setDraft('')
    dispatch({ type: 'TAP_SYMPTOM', symptom })
  }

  const onPickDemo = (id: DemoId) => {
    stopVoice()
    setDemoOpen(false)
    setDraft(demoById(id).transcript)
    setGridForcedAt(null)
    dispatch({ type: 'LOAD_DEMO', scenario: id })
  }

  const onRestart = () => {
    stopVoice()
    setDraft('')
    setInterim('')
    setGridForcedAt(null)
    silenceCount.current = 0
    savedResult.current = null
    dispatch({ type: 'RESTART' })
  }

  const onDelete = () => {
    const res = deleteAllData()
    if (res.ok) {
      setHasSavedData(false)
      dispatch({ type: 'REVOKE_CONSENT' })
    }
    dispatch({ type: 'NOTICE', notice: res.ok ? 'deleted' : 'storageFailed' })
  }

  const onToggleLang = () => {
    stopVoice()
    setLang((l) => (l === 'te' ? 'en' : 'te'))
  }

  const voice: VoiceProps = {
    available: recognitionSupported && !micBlocked,
    listening,
    interim,
    onMic,
  }

  const showGrid =
    state.failures >= MAX_FAILURES_BEFORE_GRID ||
    gridForcedAt === 'describe' ||
    state.notice === 'notUnderstood' ||
    !recognitionSupported ||
    micBlocked

  // Explain once on screen why the mic is missing.
  const notice = state.notice ?? (!recognitionSupported && state.step === 'describe' ? 'unsupported' : null)

  return (
    <div className="app" lang={lang}>
      <Header lang={lang} onToggleLang={onToggleLang} onOpenDemo={() => setDemoOpen(true)} />
      <main className="main">
        {voiceAvailable === false && (
          <p className="voice-note small" data-testid="voice-missing">
            🔇 {t(lang, 'voiceMissing')}
          </p>
        )}
        <Notice notice={notice} lang={lang} />
        {state.step === 'welcome' && <WelcomeScreen lang={lang} voice={voice} onConsent={giveConsent} />}
        {state.step === 'who' && <WhoScreen lang={lang} voice={voice} onPatient={(patient) => dispatch({ type: 'PATIENT', patient })} />}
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
            onTapSymptom={onTapSymptom}
          />
        )}
        {state.step === 'confirm' && (
          <ConfirmScreen
            lang={lang}
            voice={voice}
            state={state}
            onConfirm={(ok) => dispatch({ type: 'CONFIRM', ok })}
            onRemove={(symptom) => dispatch({ type: 'REMOVE_SYMPTOM', symptom })}
            onSayAgain={() => {
              dispatch({ type: 'CONFIRM', ok: false })
              setMicUnlocked(true)
            }}
            onEdit={() => dispatch({ type: 'CONFIRM', ok: false })}
          />
        )}
        {state.step === 'clarify' && <ClarifyScreen lang={lang} voice={voice} onClarify={(symptom) => dispatch({ type: 'CLARIFY', symptom })} />}
        {state.step === 'followup' && state.question && (
          <FollowupScreen lang={lang} voice={voice} question={state.question} onAnswer={dispatch} />
        )}
        {state.step === 'result' && (
          <ResultScreen
            lang={lang}
            state={state}
            voice={voice}
            canReplay={voiceAvailable === true}
            canDelete={hasSavedData}
            onReplay={() => void sayThenListen(promptSentences(state, lang), false)}
            onRestart={onRestart}
            onDelete={onDelete}
            onMisheard={() => dispatch({ type: 'BACK_TO_DESCRIBE' })}
          />
        )}
      </main>
      <DemoPanel lang={lang} open={demoOpen} onPick={onPickDemo} onClose={() => setDemoOpen(false)} />
    </div>
  )
}
