import type { Duration, Lang, Patient, Reason, Severity, SymptomId, Tier } from '../domain/types'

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

/** Only structured data is sent for an explanation, never the user's own words. */
export interface ExplainRequest {
  tier: Tier
  reasons: Reason[]
  symptoms: SymptomId[]
  patient: Patient | null
  lang: Lang
}

export const MAX_TRANSCRIPT_CHARS = 600
