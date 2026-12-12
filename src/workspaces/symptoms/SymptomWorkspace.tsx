import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Sparkles, Volume2, VolumeX } from 'lucide-react'
import { requestExplanation, requestUnderstanding } from '../../ai/client'
import { MAX_TRANSCRIPT_CHARS, type AiUnderstanding } from '../../ai/types'
import { useAi } from '../../app/AiContext'
import { useDemo } from '../../app/DemoContext'
import { useLang } from '../../app/LangContext'
import {
  interpretDuration,
  interpretPainLocation,
  interpretPatient,
  interpretRedFlagAnswer,
  interpretSeverity,
  interpretYesNo,
  isReplayCommand,
} from '../../domain/answers'
import { MAX_FAILURES_BEFORE_GRID, flowReducer, initialFlowState, type AnswerEvent, type FlowEvent, type QuestionId, type Step } from '../../domain/flow'
import { demoById } from '../../domain/demo'
import { parseTranscript } from '../../domain/parser'
import { isEmergencySymptom } from '../../domain/symptoms'
import type { DemoId, Lang, SymptomId, TriageResult } from '../../domain/types'
import { AUDIO_BLOCKED, NOTICES, t } from '../../i18n/strings'
import { VoiceController, createSpeechAdapter, type ListenOutcome, type SpeechLang } from '../../speech'
import { createSessionRecord, deleteAllData, removeSession, saveConsent, saveSession, storedConsent } from '../../storage/history'
import { Notice, Stepper, VoiceDock } from '../../ui/components'
import { promptSentences } from '../../ui/prompts'
import {
  ClarifyScreen,
  ConfirmScreen,
  DescribeScreen,
  FollowupScreen,
  ResultScreen,
  WelcomeScreen,
  WhoScreen,
  type ExplanationView,
  type VoiceProps,
} from '../../ui/screens'

/** Steps where listening restarts automatically after the prompt. The result screen listens only on a mic tap. */
const VOICE_STEPS: ReadonlySet<Step> = new Set(['welcome', 'who', 'describe', 'confirm', 'clarify', 'followup'])
const LOW_CONFIDENCE = 0.6

export function SymptomWorkspace() {
  const { lang } = useLang()
  const { openDemo } = useDemo()
  const location = useLocation()
  const navigate = useNavigate()
  const [state, dispatch] = useReducer(flowReducer, initialFlowState)
  const [controller] = useState(() => new VoiceController(createSpeechAdapter()))
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const speakSeq = useRef(0)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [draft, setDraft] = useState('')
  const [micUnlocked, setMicUnlocked] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [hasSavedData, setHasSavedData] = useState(() => storedConsent())
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const silenceCount = useRef(0)
  const listenSeq = useRef(0)
  const savedResult = useRef<TriageResult | null>(null)
  const savedRecordId = useRef<string | null>(null)
  const { status: aiStatus, provider: aiProvider } = useAi()
  const [thinking, setThinking] = useState(false)
  const understandSeq = useRef(0)
  const understandAbort = useRef<AbortController | null>(null)
  const [explanation, setExplanation] = useState<{ result: TriageResult; lang: Lang; text: string | null } | null>(null)

  const speechLang: SpeechLang = lang === 'te' ? 'te-IN' : 'en-IN'
  const recognitionSupported = controller.recognitionSupported

  // Latest values for async speech callbacks (avoids stale closures). Declared first so it runs first.
  const latest = useRef({ state, lang, speechLang, micUnlocked, micBlocked, voiceAvailable, aiStatus })
  useEffect(() => {
    latest.current = { state, lang, speechLang, micUnlocked, micBlocked, voiceAvailable, aiStatus }
  })

  const cancelUnderstanding = useCallback(() => {
    understandSeq.current++
    understandAbort.current?.abort()
    understandAbort.current = null
    setThinking(false)
  }, [])

  // Abort an in-flight AI call when leaving the workspace.
  useEffect(() => cancelUnderstanding, [cancelUnderstanding])

  /**
   * Rules first, AI second. An emergency the rules already recognise is dispatched at once (never
   * delayed by a network call); otherwise the AI may add what the word list missed. On AI failure
   * the reducer falls back to the rules and shows a notice.
   */
  const submitTranscript = useCallback(
    async (text: string, demo?: DemoId) => {
      cancelUnderstanding()
      const { aiStatus: ai, state: s } = latest.current
      const toEvent = (aiResult?: AiUnderstanding | null): FlowEvent =>
        demo ? { type: 'LOAD_DEMO', scenario: demo, ai: aiResult } : { type: 'TRANSCRIPT', text, ai: aiResult }
      const trimmed = text.trim()
      const emergencyByRules = parseTranscript(trimmed).symptoms.some(isEmergencySymptom)
      if (ai !== 'on' || !trimmed || trimmed.length > MAX_TRANSCRIPT_CHARS || emergencyByRules) {
        dispatch(toEvent())
        return
      }
      const seq = understandSeq.current
      const ctrl = new AbortController()
      understandAbort.current = ctrl
      setThinking(true)
      const result = await requestUnderstanding({ transcript: trimmed, patient: demo ? 'self' : s.patient }, ctrl.signal)
      if (seq !== understandSeq.current) return // superseded (restart, new input)
      understandAbort.current = null
      setThinking(false)
      dispatch(toEvent(result))
    },
    [cancelUnderstanding],
  )

  useEffect(() => {
    const demoId = (location.state as { demoId?: DemoId } | null)?.demoId
    if (!demoId) return
    savedResult.current = null
    savedRecordId.current = null
    // Started as a callback (not in the effect body); a repeat run supersedes the earlier call.
    queueMicrotask(() => void submitTranscript(demoById(demoId).transcript, demoId))
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate, submitTranscript])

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
    const { state: s, micUnlocked: unlocked, micBlocked: blocked } = latest.current
    if (!unlocked || blocked || !controller.recognitionSupported) return false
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
    async (sentences: string[], listenAfter: boolean) => {
      const { speechLang: sl, voiceAvailable: va } = latest.current
      const toSay = va ? sentences : []
      const id = ++speakSeq.current
      if (toSay.length > 0) setSpeaking(true) // drives Vaani's speaking animation
      const res = await controller.say(toSay, sl)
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
        // "ఊపిరి ఆడటం లేదు" (can't breathe) contains "లేదు" but means YES
        const v = interpretRedFlagAnswer(text)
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
      const { state: s, lang: l } = latest.current
      const lowConfidence = confidence !== null && confidence < LOW_CONFIDENCE
      if (s.step === 'describe') {
        setDraft(text)
        if (lowConfidence) {
          dispatch({ type: 'NOTICE', notice: 'lowConfidence' })
          void sayThenListen([NOTICES.lowConfidence[l]], false)
        } else {
          void submitTranscript(text)
        }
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
          if (isReplayCommand(text)) void sayThenListen(promptSentences(s, l), false)
          else dispatch({ type: 'NOTICE', notice: 'replayHint' })
          return
      }
    },
    [answerByVoice, giveConsent, reask, sayThenListen, submitTranscript],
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
    if (res.saved) savedRecordId.current = record.id
    if (!res.ok) dispatch({ type: 'NOTICE', notice: 'storageFailed' })
  }, [state, lang])

  // AI explanation of the result (never blocks the result; the fixed "why" text is always shown too).
  useEffect(() => {
    const result = state.result
    if (state.step !== 'result' || !result || aiStatus !== 'on') return
    const ctrl = new AbortController()
    void requestExplanation({ tier: result.tier, reasons: result.reasons, symptoms: state.symptoms, patient: state.patient, lang }, ctrl.signal).then(
      (text) => {
        if (!ctrl.signal.aborted) setExplanation({ result, lang, text })
      },
    )
    return () => ctrl.abort()
  }, [state.step, state.result, state.symptoms, state.patient, lang, aiStatus])

  let explanationView: ExplanationView = { kind: 'none' }
  if (aiStatus === 'on' && state.result) {
    if (explanation && explanation.result === state.result && explanation.lang === lang) {
      explanationView = explanation.text ? { kind: 'ready', text: explanation.text } : { kind: 'unavailable' }
    } else {
      explanationView = { kind: 'loading' }
    }
  }

  // ---- user actions ----
  const stopVoice = () => {
    listenSeq.current++
    speakSeq.current++
    setListening(false)
    setSpeaking(false)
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
    void submitTranscript(draft.trim())
  }

  const onKeyboard = () => {
    stopVoice()
    textareaRef.current?.focus()
  }

  const onRetry = () => {
    setMicUnlocked(true)
    setMicBlocked(false)
    silenceCount.current = 0
    void listenOnce()
  }

  const onTapSymptom = (symptom: SymptomId) => {
    stopVoice()
    cancelUnderstanding()
    setDraft('')
    dispatch({ type: 'TAP_SYMPTOM', symptom })
  }

  const onRestart = () => {
    stopVoice()
    cancelUnderstanding()
    setDraft('')
    setInterim('')
    silenceCount.current = 0
    savedResult.current = null
    savedRecordId.current = null
    dispatch({ type: 'RESTART' })
  }

  const onMisheard = () => {
    // The emergency came from misheard speech: don't keep it as a real session
    if (savedRecordId.current) removeSession(savedRecordId.current)
    savedRecordId.current = null
    savedResult.current = null
    cancelUnderstanding()
    dispatch({ type: 'BACK_TO_DESCRIBE' })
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

  const onListenNow = () => {
    setAudioBlocked(false)
    void sayThenListen(promptSentences(state, lang), true)
  }

  const onReadAloud = useCallback(() => {
    setAudioBlocked(false)
    void sayThenListen(promptSentences(state, lang), false)
  }, [lang, sayThenListen, state])

  const onSubmitWhoText = useCallback(
    (text: string) => {
      const patient = interpretPatient(text)
      if (patient) dispatch({ type: 'PATIENT', patient })
      else reask()
    },
    [reask],
  )

  const voice: VoiceProps = {
    available: recognitionSupported,
    listening,
    speaking,
    interim,
    onMic,
    onReadAloud: voiceAvailable ? onReadAloud : undefined,
  }
  const showGrid = state.showGrid || !recognitionSupported || micBlocked
  // Explain on screen why the mic is missing.
  const notice = state.notice ?? (!recognitionSupported && state.step === 'describe' ? 'unsupported' : null)
  const showVoiceDock = VOICE_STEPS.has(state.step) && state.step !== 'describe' && recognitionSupported

  const onStartCheck = () => {
    document.getElementById('privacy-consent')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <Stepper step={state.step} lang={lang} />
          {voiceAvailable === false && (
            <div className="voice-note" role="status" data-testid="voice-missing">
              <VolumeX size={18} aria-hidden="true" />
              <div>
                <p className="voice-note-title">{t(lang, 'voiceMissing')}</p>
                <p className="voice-note-desc">{t(lang, 'voiceMissingDesc')}</p>
              </div>
            </div>
          )}
          {audioBlocked && voiceAvailable && (
            <div className="notice notice-info audio-blocked" role="status" data-testid="audio-blocked">
              <span>{AUDIO_BLOCKED[lang]}</span>
              <button type="button" className="pill-btn pill-primary" onClick={onListenNow}>
                <Volume2 size={18} aria-hidden="true" /> {t(lang, 'listenNow')}
              </button>
            </div>
          )}
          <Notice notice={notice} lang={lang} onRetry={recognitionSupported ? onRetry : undefined} />
          {thinking && (
            <p className="notice notice-info ai-thinking" role="status" data-testid="ai-thinking">
              <Sparkles size={20} aria-hidden="true" /> <span>{t(lang, 'aiThinking')}</span>
            </p>
          )}
          {state.step === 'welcome' && (
            <WelcomeScreen
              lang={lang}
              voice={voice}
              onConsent={giveConsent}
              onOpenDemo={openDemo}
              onStartCheck={onStartCheck}
            />
          )}
          {state.step === 'who' && (
            <WhoScreen
              lang={lang}
              voice={voice}
              onPatient={(patient) => dispatch({ type: 'PATIENT', patient })}
              onSubmitText={onSubmitWhoText}
            />
          )}
          {state.step === 'describe' && (
            <DescribeScreen
              lang={lang}
              voice={voice}
              draft={draft}
              showGrid={showGrid}
              aiOn={aiStatus === 'on'}
              aiProvider={aiProvider}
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
            // key: remount per question so focus moves to the new question for screen readers
            <FollowupScreen
              key={state.question}
              lang={lang}
              voice={voice}
              question={state.question}
              answers={state.answers}
              onAnswer={dispatch}
              onPrev={() => dispatch({ type: 'PREV_QUESTION' })}
            />
          )}
          {state.step === 'result' && (
            <ResultScreen
              lang={lang}
              state={state}
              canReplay={voiceAvailable === true}
              canDelete={hasSavedData}
              onReplay={() => void sayThenListen(promptSentences(state, lang), false)}
              explanation={explanationView}
              onHearExplanation={(text) => void sayThenListen([text], false)}
              onRestart={onRestart}
              onDelete={onDelete}
              onMisheard={onMisheard}
            />
          )}
      {showVoiceDock && <VoiceDock lang={lang} available={recognitionSupported} listening={listening} interim={interim} onMic={onMic} />}
    </>
  )
}
