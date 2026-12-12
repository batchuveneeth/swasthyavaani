import { SYMPTOM_BY_ID } from '../domain/symptoms'
import type { Duration, Lang, Patient, Reason, ReasonId, Severity, SymptomId, Tier } from '../domain/types'
import { MAX_TRANSCRIPT_CHARS, type AiUnderstanding, type ExplainRequest, type UnderstandRequest } from './types'

/*
 * Runtime validation for everything that crosses the network: the AI's output (untrusted model
 * text) and the request bodies the server receives. Used by both the browser and the server.
 */

export const SYMPTOM_IDS = Object.keys(SYMPTOM_BY_ID) as SymptomId[]
export const DURATIONS: readonly Duration[] = ['today', 'days2to3', 'over3']
export const SEVERITIES: readonly Severity[] = ['mild', 'moderate', 'severe']
const PATIENTS: readonly Patient[] = ['self', 'child', 'elderly', 'pregnant']
const TIERS: readonly Tier[] = ['emergency', 'urgent', 'nonurgent']
const LANGS: readonly Lang[] = ['te', 'en']
// A Record keyed by ReasonId: TypeScript fails the build if a new reason is added to types.ts but not here.
const REASON_ID_SET: Record<ReasonId, true> = {
  'emergency.symptom': true,
  'emergency.breathing_yes': true,
  'emergency.breathing_unknown': true,
  'emergency.chest_yes': true,
  'emergency.chest_unknown': true,
  'emergency.fever_neck_stiffness': true,
  'urgent.severity_severe': true,
  'urgent.severity_unknown': true,
  'urgent.duration_over3': true,
  'urgent.duration_unknown': true,
  'urgent.gi_weakness': true,
  'urgent.fever_vulnerable': true,
  'urgent.pregnancy_warning': true,
  'urgent.child_dehydration': true,
  'urgent.injury_warning': true,
  'urgent.elderly_fever': true,
  'urgent.bp_warning': true,
  'urgent.fever_rash': true,
  'urgent.dehydration_risk': true,
  'urgent.elderly_injury': true,
  'nonurgent.default': true,
}
const REASON_IDS = Object.keys(REASON_ID_SET) as ReasonId[]

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function oneOf<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === 'string' && (list as readonly string[]).includes(v)
}

function isSymptom(v: unknown): v is SymptomId {
  return oneOf(SYMPTOM_IDS, v)
}

/** AI output → trusted shape. Unknown IDs are dropped (never guessed); a wrong overall shape is rejected. */
export function parseUnderstanding(raw: unknown): AiUnderstanding | null {
  if (!isRecord(raw) || !Array.isArray(raw.symptoms)) return null
  const symptoms: SymptomId[] = []
  for (const s of raw.symptoms) if (isSymptom(s) && !symptoms.includes(s)) symptoms.push(s)
  const result: AiUnderstanding = { symptoms }
  if (oneOf(DURATIONS, raw.duration)) result.duration = raw.duration
  if (oneOf(SEVERITIES, raw.severity)) result.severity = raw.severity
  return result
}

export function parseUnderstandRequest(raw: unknown): UnderstandRequest | null {
  if (!isRecord(raw) || typeof raw.transcript !== 'string') return null
  const transcript = raw.transcript.trim()
  if (!transcript || transcript.length > MAX_TRANSCRIPT_CHARS) return null
  const patient = raw.patient ?? null
  if (patient !== null && !oneOf(PATIENTS, patient)) return null
  return { transcript, patient }
}

function parseReason(raw: unknown): Reason | null {
  if (!isRecord(raw) || !oneOf(REASON_IDS, raw.id)) return null
  if (raw.symptom === undefined) return { id: raw.id }
  return isSymptom(raw.symptom) ? { id: raw.id, symptom: raw.symptom } : null
}

export function parseExplainRequest(raw: unknown): ExplainRequest | null {
  if (!isRecord(raw) || !oneOf(TIERS, raw.tier) || !oneOf(LANGS, raw.lang)) return null
  if (!Array.isArray(raw.reasons) || !Array.isArray(raw.symptoms)) return null
  if (raw.reasons.length > 30 || raw.symptoms.length > SYMPTOM_IDS.length) return null
  const reasons = raw.reasons.map(parseReason)
  if (reasons.some((r) => r === null)) return null
  if (!raw.symptoms.every(isSymptom)) return null
  const patient = raw.patient ?? null
  if (patient !== null && !oneOf(PATIENTS, patient)) return null
  return { tier: raw.tier, reasons: reasons as Reason[], symptoms: raw.symptoms, patient, lang: raw.lang }
}
