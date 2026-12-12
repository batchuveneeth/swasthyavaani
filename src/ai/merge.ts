import type { ParseResult } from '../domain/parser'
import { PAIN_LOCATIONS } from '../domain/symptoms'
import type { Duration, Severity, SymptomId } from '../domain/types'
import type { AiUnderstanding } from './types'

export interface MergedParse extends ParseResult {
  /** Symptoms only the AI understood (shown with an "AI" tag so the user can check them). */
  aiAdded: SymptomId[]
}

const DURATION_RANK: Record<Duration, number> = { today: 0, days2to3: 1, over3: 2 }
const SEVERITY_RANK: Record<Severity, number> = { mild: 0, moderate: 1, severe: 2 }

function longer(a?: Duration, b?: Duration): Duration | undefined {
  if (!a) return b
  if (!b) return a
  return DURATION_RANK[b] > DURATION_RANK[a] ? b : a
}

function worse(a?: Severity, b?: Severity): Severity | undefined {
  if (!a) return b
  if (!b) return a
  return SEVERITY_RANK[b] > SEVERITY_RANK[a] ? b : a
}

/**
 * Combine the rule-based parse with the AI's understanding. SAFETY: the AI can only escalate.
 *  - symptoms: union (a symptom the rules found is never dropped);
 *  - a symptom the AI says is present wins over a rule negation (false alarm > missed emergency);
 *  - duration: the longer one; severity: the worse one.
 * The triage pathway itself is still decided by the fixed rules in `triage()`.
 */
export function mergeUnderstanding(rules: ParseResult, ai: AiUnderstanding | null): MergedParse {
  if (!ai) return { ...rules, symptoms: [...rules.symptoms], negated: [...rules.negated], uncertain: [...rules.uncertain], aiAdded: [] }

  const aiAdded = ai.symptoms.filter((s) => !rules.symptoms.includes(s))
  const symptoms = [...rules.symptoms, ...aiAdded]
  const negated = rules.negated.filter((s) => !symptoms.includes(s))
  const painPlaced = ai.symptoms.some((s) => PAIN_LOCATIONS.includes(s))
  const uncertain = painPlaced ? [] : [...rules.uncertain]

  const merged: MergedParse = { symptoms, negated, uncertain, aiAdded }
  const duration = longer(rules.duration, ai.duration)
  const severity = worse(rules.severity, ai.severity)
  if (duration) merged.duration = duration
  if (severity) merged.severity = severity
  return merged
}
