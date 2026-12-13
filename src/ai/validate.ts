import { SYMPTOM_BY_ID } from '../domain/symptoms'
import type { Duration, Patient, Severity, SymptomId } from '../domain/types'
import { MAX_TRANSCRIPT_CHARS, type AiUnderstanding, type UnderstandRequest } from './types'

/*
 * Runtime validation for everything that crosses the network: the AI's output (untrusted model
 * text) and the request bodies the server receives. Used by both the browser and the server.
 */

export const SYMPTOM_IDS = Object.keys(SYMPTOM_BY_ID) as SymptomId[]
export const DURATIONS: readonly Duration[] = ['today', 'days2to3', 'over3']
export const SEVERITIES: readonly Severity[] = ['mild', 'moderate', 'severe']
const PATIENTS: readonly Patient[] = ['self', 'child', 'elderly', 'pregnant']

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


