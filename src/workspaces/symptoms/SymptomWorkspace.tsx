import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { HeartPulse, Volume2, VolumeX } from 'lucide-react'
import { requestAssessment, requestUnderstanding } from '../../ai/client'
import { MAX_TRANSCRIPT_CHARS, type AiUnderstanding } from '../../ai/types'
import { useAi } from '../../app/AiContext'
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
import type { DemoId, SymptomId } from '../../domain/types'
import { AUDIO_BLOCKED, NOTICES, t } from '../../i18n/strings'
import { VoiceController, createSpeechAdapter, type ListenOutcome, type SpeechLang } from '../../speech'
import { BackButton, Notice, Stepper, VoiceDock } from '../../ui/components'
import { promptSentences } from '../../ui/prompts'
import {
  ClarifyScreen,
  ConfirmScreen,
  DescribeScreen,
  FollowupScreen,
  ResultScreen,
  WelcomeScreen,
  WhoScreen,
  type VoiceProps,
} from '../../ui/screens'

/** Steps where listening restarts automatically after the prompt. The result screen listens only on a mic tap. */
const VOICE_STEPS: ReadonlySet<Step> = new Set(['who', 'describe', 'confirm', 'clarify', 'followup'])
const LOW_CONFIDENCE = 0.6

export function SymptomWorkspace() {
  const { lang } = useLang()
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
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const silenceCount = useRef(0)
  const listenSeq = useRef(0)
  const aiStatus = useAi()
  const [thinking, setThinking] = useState(false)
  const understandSeq = useRef(0)
  const understandAbort = useRef<AbortController | null>(null)

  // With the AI up, the result waits for its answer (emergencies by the rules never wait).
  const awaitingAi = aiStatus === 'on' && state.step === 'result' && !!state.result && state.result.tier !== 'emergency' && !state.aiDone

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

  // Leaving the workspace must close the mic and silence the voice, or it talks over the next screen.
  useEffect(() => () => controller.release(), [controller])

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
    [answerByVoice, reask, sayThenListen, submitTranscript],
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
    // The home screen waits for a tap: browsers block audio before one. It has its own Listen button.
    if (voiceAvailable === null || awaitingAi || state.step === 'welcome') return
    void sayThenListen(promptSentences(latest.current.state, lang), true)
  }, [state.step, state.question, confirmKey, lang, voiceAvailable, awaitingAi, sayThenListen])

  // Speak "not understood" (the screen does not change, so the prompt effect does not run).
  useEffect(() => {
    if (state.notice === 'notUnderstood') void sayThenListen([NOTICES.notUnderstood[latest.current.lang]], true)
  }, [state.notice, state.failures, sayThenListen])

  // With the AI up, it gives the final answer (the rules result is a floor it cannot go below).
  // Emergencies by the rules are shown at once, never delayed by a network call.
  useEffect(() => {
    const result = state.result
    if (!awaitingAi || !result) return
    const ctrl = new AbortController()
    void requestAssessment(
      { transcript: state.transcript, patient: state.patient, symptoms: state.symptoms, answers: state.answers, rules_tier: result.tier, lang },
      ctrl.signal,
    ).then((ai) => {
      if (ctrl.signal.aborted) return
      dispatch(ai ? { type: 'AI_ASSESSMENT', tier: ai.tier, message: ai.message } : { type: 'AI_UNAVAILABLE' })
    })
    return () => ctrl.abort()
  }, [awaitingAi, state.result, state.transcript, state.patient, state.symptoms, state.answers, lang])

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
    dispatch({ type: 'RESTART' })
  }

  const onMisheard = () => {
    cancelUnderstanding()
    dispatch({ type: 'BACK_TO_DESCRIBE' })
  }

  const onBack = () => {
    stopVoice()
    cancelUnderstanding()
    dispatch({ type: 'BACK' })
  }

  const onListenNow = () => {
    setAudioBlocked(false)
    void sayThenListen(promptSentences(state, lang), true)
  }

  const onReadAloud = useCallback(() => {
    setAudioBlocked(false)
    void sayThenListen(promptSentences(state, lang), false)
  }, [lang, sayThenListen, state])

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

  return (
    <>
      <Stepper step={state.step} lang={lang} />
      {state.step !== 'welcome' && <BackButton lang={lang} onBack={onBack} />}
      {voiceAvailable === false && state.step !== 'welcome' && (
        <p className="voice-note" role="status" data-testid="voice-missing">
          <VolumeX size={18} aria-hidden="true" /> {t(lang, 'voiceMissing')}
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
      <Notice notice={notice} lang={lang} onRetry={recognitionSupported ? onRetry : undefined} />
      {(thinking || awaitingAi) && (
        <p className="notice notice-info ai-thinking" role="status" data-testid="ai-thinking">
          <HeartPulse size={20} aria-hidden="true" /> <span>{t(lang, 'aiThinking')}</span>
        </p>
      )}
      {state.step === 'welcome' && (
        <WelcomeScreen
          lang={lang}
          voice={voice}
          onStartCheck={() => {
            stopVoice()
            dispatch({ type: 'START' })
          }}
          onPrescription={() => navigate('/prescriptions')}
        />
      )}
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
          onTypingStart={stopVoice}
          onTapSymptom={onTapSymptom}
        />
      )}
      {state.step === 'confirm' && (
        <ConfirmScreen lang={lang} voice={voice} state={state} onConfirm={(ok) => dispatch({ type: 'CONFIRM', ok })} />
      )}
      {state.step === 'clarify' && <ClarifyScreen lang={lang} voice={voice} onClarify={(symptom) => dispatch({ type: 'CLARIFY', symptom })} />}
      {state.step === 'followup' && state.question && (
        // key: remount per question so focus moves to the new question for screen readers
        <FollowupScreen
          key={state.question}
          lang={lang}
          voice={voice}
          question={state.question}
          onAnswer={dispatch}
        />
      )}
      {state.step === 'result' && !awaitingAi && (
        <ResultScreen lang={lang} state={state} onReplay={voice.onReadAloud} onRestart={onRestart} onMisheard={onMisheard} />
      )}
      {showVoiceDock && <VoiceDock lang={lang} available={recognitionSupported} listening={listening} speaking={speaking} interim={interim} onMic={onMic} />}
    </>
  )
}
