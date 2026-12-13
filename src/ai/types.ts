import type { Duration, Patient, Severity, SymptomId } from '../domain/types'

/**
 * What the AI understood from a free description, already validated against the app's own
 * symptom list. It is advisory: `mergeUnderstanding` can only ADD to the rule-based parse.
 */
export interface AiUnderstanding {
  symptoms: SymptomId[]
  duration?: Duration
  severity?: Severity
}

export interface UnderstandRequest {
  transcript: string
  patient: Patient | null
}


export const MAX_TRANSCRIPT_CHARS = 600
