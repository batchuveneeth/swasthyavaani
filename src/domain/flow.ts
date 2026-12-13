import { mergeUnderstanding } from '../ai/merge'
import type { AiUnderstanding } from '../ai/types'
import { demoById } from './demo'
import { parseTranscript } from './parser'
import { isEmergencySymptom } from './symptoms'
import { triage } from './triage'
import type { Answers, DemoId, Duration, Patient, Severity, SymptomId, Tier, TriageResult, YesNo } from './types'

export type Step = 'welcome' | 'who' | 'describe' | 'confirm' | 'clarify' | 'followup' | 'result'

export type QuestionId = keyof Answers
export const QUESTION_ORDER: readonly QuestionId[] = ['breathing', 'chestOrDizzy', 'duration', 'severity']

export type NoticeId =
  | 'notUnderstood'
  | 'noise'
  | 'silence'
  | 'permissionDenied'
  | 'unsupported'
  | 'network'
  | 'lowConfidence'
  | 'reask'
  | 'tapOptions'
  | 'recognitionError'
  | 'replayHint'

export interface FlowState {
  step: Step
  patient: Patient | null
  transcript: string
  symptoms: SymptomId[]
  /** Symptoms only the AI understood: tagged "AI" on the confirm screen so the user can check them. */
  aiSymptoms: SymptomId[]
  negated: SymptomId[]
  /** Pain was mentioned without a body part: ask where before follow-ups. */
  uncertainPain: boolean
  answers: Answers
  question: QuestionId | null
  result: TriageResult | null
  /** Guidance written by the AI for the final pathway (null: show the app's own text). */
  aiMessage: string | null
  /** The AI has answered (or failed) for the current result; with the AI on, the result waits for this. */
  aiDone: boolean
  /** The emergency came from speech recognition, so offer "that's not what I said". */
  emergencyFromTranscript: boolean
  /** Consecutive recognition failures; 3 or more shows the icon grid. */
  failures: number
  /** Icon grid stays visible once shown (not understood, 3 failures, repeated silence) until restart. */
  showGrid: boolean
  notice: NoticeId | null
  demo: DemoId | null
}

export type FlowEvent =
  | { type: 'START' }
  | { type: 'PATIENT'; patient: Patient }
  /** `ai`: undefined = AI not used; null = AI call failed (rules only). */
  | { type: 'TRANSCRIPT'; text: string; ai?: AiUnderstanding | null }
  | { type: 'TAP_SYMPTOM'; symptom: SymptomId }
  | { type: 'CONFIRM'; ok: boolean }
  | { type: 'CLARIFY'; symptom: SymptomId | null }
  | { type: 'ANSWER'; question: 'breathing' | 'chestOrDizzy'; value: YesNo }
  | { type: 'ANSWER'; question: 'duration'; value: Duration | 'unknown' }
  | { type: 'ANSWER'; question: 'severity'; value: Severity | 'unknown' }
  | { type: 'FAILURE'; notice: NoticeId }
  | { type: 'NOTICE'; notice: NoticeId | null }
  | { type: 'SHOW_GRID' }
  | { type: 'LOAD_DEMO'; scenario: DemoId; ai?: AiUnderstanding | null }
  | { type: 'BACK_TO_DESCRIBE' }
  /** The AI's pathway and guidance for the current result. The rules result is a floor: never lowered. */
  | { type: 'AI_ASSESSMENT'; tier: Tier; message: string | null }
  /** The AI call failed: show the rules result as it is. */
  | { type: 'AI_UNAVAILABLE' }
  | { type: 'PREV_QUESTION' }
  /** One screen back, from anywhere. */
  | { type: 'BACK' }
  | { type: 'RESTART' }

export type AnswerEvent = Extract<FlowEvent, { type: 'ANSWER' }>

export const MAX_FAILURES_BEFORE_GRID = 3

export const initialFlowState: FlowState = {
  step: 'welcome',
  patient: null,
  transcript: '',
  symptoms: [],
  aiSymptoms: [],
  negated: [],
  uncertainPain: false,
  answers: {},
  question: null,
  result: null,
  aiMessage: null,
  aiDone: false,
  emergencyFromTranscript: false,
  failures: 0,
  showGrid: false,
  notice: null,
  demo: null,
}

/** Decide what comes next: emergency result immediately, the next unanswered question, or the final result. */
function advance(state: FlowState): FlowState {
  const result = triage({ patient: state.patient, symptoms: state.symptoms, answers: state.answers })
  if (result.tier === 'emergency') return { ...state, step: 'result', question: null, result, aiMessage: null, aiDone: false }
  const next = QUESTION_ORDER.find((q) => state.answers[q] === undefined)
  if (next) return { ...state, step: 'followup', question: next, result: null }
  return { ...state, step: 'result', question: null, result, aiMessage: null, aiDone: false }
}

function notUnderstood(state: FlowState): FlowState {
  return { ...state, step: 'describe', notice: 'notUnderstood', failures: state.failures + 1, showGrid: true }
}

/** Anything worth confirming: symptoms, unclear pain, or a negated red flag (the questions will re-ask it). */
function hasContent(s: { symptoms: readonly unknown[]; negated: readonly unknown[]; uncertainPain: boolean }): boolean {
  return s.symptoms.length > 0 || s.negated.length > 0 || s.uncertainPain
}

/**
 * The rules parse every transcript; an AI result (when present) can only add to it.
 * The pathway is still decided by `triage()`.
 */
function applyTranscript(state: FlowState, text: string, ai: AiUnderstanding | null | undefined): FlowState {
  const parsed = mergeUnderstanding(parseTranscript(text), ai ?? null)
  if (!hasContent({ symptoms: parsed.symptoms, negated: parsed.negated, uncertainPain: parsed.uncertain.length > 0 })) {
    return notUnderstood({ ...state, transcript: text, aiSymptoms: [] })
  }
  const answers: Answers = {}
  if (parsed.duration) answers.duration = parsed.duration
  if (parsed.severity) answers.severity = parsed.severity
  const next: FlowState = {
    ...state,
    transcript: text,
    symptoms: parsed.symptoms,
    aiSymptoms: parsed.aiAdded,
    negated: parsed.negated,
    uncertainPain: parsed.uncertain.length > 0,
    answers,
    failures: 0,
    notice: null,
    result: null,
    aiMessage: null,
    aiDone: false,
    question: null,
  }
  if (parsed.symptoms.some(isEmergencySymptom)) {
    return { ...advance(next), emergencyFromTranscript: true }
  }
  return { ...next, step: 'confirm' }
}

export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    case 'START':
      return { ...state, step: 'who', notice: null }

    case 'PATIENT':
      return { ...state, patient: event.patient, step: 'describe', notice: null }

    case 'TRANSCRIPT':
      return applyTranscript(state, event.text, event.ai)

    case 'TAP_SYMPTOM': {
      const next: FlowState = {
        ...state,
        transcript: '',
        symptoms: [event.symptom],
        aiSymptoms: [],
        negated: [],
        uncertainPain: false,
        answers: {},
        failures: 0,
        notice: null,
        emergencyFromTranscript: false,
      }
      return isEmergencySymptom(event.symptom) ? advance(next) : { ...next, step: 'confirm' }
    }

    case 'CONFIRM':
      if (!event.ok) return { ...state, step: 'describe', notice: null }
      if (state.uncertainPain) return { ...state, step: 'clarify', notice: null }
      if (!hasContent(state)) return notUnderstood(state)
      return advance({ ...state, notice: null })

    case 'CLARIFY': {
      const symptoms =
        event.symptom && !state.symptoms.includes(event.symptom) ? [...state.symptoms, event.symptom] : state.symptoms
      const next = { ...state, symptoms, uncertainPain: false, notice: null }
      return hasContent(next) ? advance(next) : notUnderstood(next)
    }

    case 'ANSWER':
      return advance({ ...state, answers: { ...state.answers, [event.question]: event.value }, notice: null })

    case 'FAILURE': {
      const failures = state.failures + 1
      return { ...state, failures, notice: event.notice, showGrid: state.showGrid || failures >= MAX_FAILURES_BEFORE_GRID }
    }

    case 'NOTICE':
      return { ...state, notice: event.notice }

    case 'SHOW_GRID':
      return { ...state, showGrid: true }

    case 'LOAD_DEMO': {
      const base: FlowState = { ...initialFlowState, patient: 'self', step: 'describe', demo: event.scenario }
      return applyTranscript(base, demoById(event.scenario).transcript, event.ai)
    }

    case 'BACK_TO_DESCRIBE':
      return {
        ...state,
        step: 'describe',
        result: null,
        aiMessage: null,
        aiDone: false,
        question: null,
        symptoms: [],
        aiSymptoms: [],
        negated: [],
        uncertainPain: false,
        answers: {},
        emergencyFromTranscript: false,
        notice: null,
      }

    case 'PREV_QUESTION': {
      if (state.step !== 'followup' || !state.question) return state
      const idx = QUESTION_ORDER.indexOf(state.question)
      if (idx <= 0) return { ...state, step: 'confirm', question: null, notice: null }
      const prevQ = QUESTION_ORDER[idx - 1]!
      return { ...state, question: prevQ, notice: null }
    }

    case 'BACK':
      switch (state.step) {
        case 'welcome':
          return state
        case 'who':
          return initialFlowState
        case 'describe':
          return { ...state, step: 'who', notice: null }
        case 'clarify':
          return { ...state, step: 'confirm', notice: null }
        case 'followup':
          return flowReducer(state, { type: 'PREV_QUESTION' })
        default:
          return flowReducer(state, { type: 'BACK_TO_DESCRIBE' })
      }

    case 'AI_ASSESSMENT': {
      if (state.step !== 'result' || !state.result) return state
      const rank: Record<Tier, number> = { nonurgent: 0, urgent: 1, emergency: 2 }
      const raised = rank[event.tier] > rank[state.result.tier]
      const tier = raised ? event.tier : state.result.tier
      const result: TriageResult = raised ? { tier, reasons: [{ id: 'ai.raised' }, ...state.result.reasons] } : state.result
      // Guidance written for a lower pathway than the floor is not shown.
      return { ...state, result, aiMessage: event.tier === tier ? event.message : null, aiDone: true }
    }

    case 'AI_UNAVAILABLE':
      return state.step === 'result' ? { ...state, aiDone: true } : state

    case 'RESTART':
      return initialFlowState
  }
}
