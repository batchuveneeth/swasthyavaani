import {
  interpretDuration,
  interpretPainLocation,
  interpretPatient,
  interpretRedFlagAnswer,
  interpretSeverity,
  interpretYesNo,
  isReplayCommand,
} from '../domain/answers'
import type { AnswerEvent, FlowEvent, QuestionId, Step } from '../domain/flow'
import type { Patient, SymptomId } from '../domain/types'

export type InputMode = 'voice' | 'text' | 'tap'
export type InputSource = InputMode
export type AppArea = 'triage' | 'prescription'

export type UserIntent =
  | { type: 'CONSENT'; granted: boolean }
  | { type: 'SELECT_PATIENT'; patient: Patient }
  | { type: 'DESCRIBE_SYMPTOMS'; text: string }
  | { type: 'TAP_SYMPTOM'; symptom: SymptomId }
  | { type: 'REMOVE_SYMPTOM'; symptom: SymptomId }
  | { type: 'CONFIRM'; ok: boolean }
  | { type: 'CLARIFY_PAIN'; symptom: SymptomId | null }
  | { type: 'ANSWER_FOLLOWUP'; event: AnswerEvent }
  | { type: 'REPLAY_GUIDANCE' }
  | { type: 'RESTART' }
  | { type: 'MISHEARD' }

const RESTART_TERMS = ['restart', 'start over', 'మళ్లీ మొదలు', 'మొదటి నుంచి']

function isRestartCommand(raw: string): boolean {
  const lower = raw.trim().toLowerCase()
  return RESTART_TERMS.some((term) => lower.includes(term))
}

/**
 * Resolves either a spoken transcript or a typed command on the active triage step
 * into the canonical UserIntent, guaranteeing voice and text share identical semantics.
 */
export function resolveTextOrVoiceIntent(
  step: Step,
  question: QuestionId | null,
  rawText: string,
): UserIntent | null {
  const text = rawText.trim()
  if (!text) return null

  switch (step) {
    case 'welcome': {
      const yn = interpretYesNo(text)
      if (yn === 'yes' || yn === 'no') return { type: 'CONSENT', granted: yn === 'yes' }
      return null
    }
    case 'who': {
      const patient = interpretPatient(text)
      return patient ? { type: 'SELECT_PATIENT', patient } : null
    }
    case 'describe':
      return { type: 'DESCRIBE_SYMPTOMS', text }
    case 'confirm': {
      const yn = interpretYesNo(text)
      if (yn === 'yes' || yn === 'no') return { type: 'CONFIRM', ok: yn === 'yes' }
      return null
    }
    case 'clarify': {
      const symptom = interpretPainLocation(text)
      if (symptom) return { type: 'CLARIFY_PAIN', symptom }
      const lower = text.toLowerCase()
      if (lower.includes('other') || lower.includes('వేరే') || lower.includes('somewhere else')) {
        return { type: 'CLARIFY_PAIN', symptom: null }
      }
      return null
    }
    case 'followup': {
      if (question === 'breathing' || question === 'chestOrDizzy') {
        const value = interpretRedFlagAnswer(text)
        return value ? { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question, value } } : null
      }
      if (question === 'duration') {
        const value = interpretDuration(text)
        return value ? { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question, value } } : null
      }
      if (question === 'severity') {
        const value = interpretSeverity(text)
        return value ? { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question, value } } : null
      }
      return null
    }
    case 'result':
      if (isReplayCommand(text)) return { type: 'REPLAY_GUIDANCE' }
      if (isRestartCommand(text)) return { type: 'RESTART' }
      return null
  }
}

/** Converts a canonical UserIntent into a FlowEvent when handled by flowReducer. */
export function intentToFlowEvent(intent: UserIntent): FlowEvent | null {
  switch (intent.type) {
    case 'CONSENT':
      return { type: 'CONSENT', granted: intent.granted }
    case 'SELECT_PATIENT':
      return { type: 'PATIENT', patient: intent.patient }
    case 'DESCRIBE_SYMPTOMS':
      return { type: 'TRANSCRIPT', text: intent.text }
    case 'TAP_SYMPTOM':
      return { type: 'TAP_SYMPTOM', symptom: intent.symptom }
    case 'REMOVE_SYMPTOM':
      return { type: 'REMOVE_SYMPTOM', symptom: intent.symptom }
    case 'CONFIRM':
      return { type: 'CONFIRM', ok: intent.ok }
    case 'CLARIFY_PAIN':
      return { type: 'CLARIFY', symptom: intent.symptom }
    case 'ANSWER_FOLLOWUP':
      return intent.event
    case 'RESTART':
      return { type: 'RESTART' }
    case 'MISHEARD':
      return { type: 'BACK_TO_DESCRIBE' }
    case 'REPLAY_GUIDANCE':
      return null
  }
}
