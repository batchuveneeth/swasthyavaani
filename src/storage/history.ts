import type { FlowState } from '../domain/flow'
import type { Duration, Lang, Patient, ReasonId, Severity, SymptomId, Tier } from '../domain/types'

/** All keys share this prefix so "Delete my data" can remove exactly our data. */
export const KEY_PREFIX = 'swasthyavaani.'
export const CONSENT_KEY = `${KEY_PREFIX}consent.v1`
export const HISTORY_KEY = `${KEY_PREFIX}history.v1`
export const MAX_SESSIONS = 20

/** One completed session. The raw transcript is deliberately NOT stored (shared phones). */
export interface SessionRecord {
  id: string
  at: string
  lang: Lang
  patient: Patient | null
  symptoms: SymptomId[]
  /** null = not asked (e.g. emergency found before the question). */
  duration: Duration | 'unknown' | null
  severity: Severity | 'unknown' | null
  tier: Tier
  reasons: ReasonId[]
}

export type StorageResult = { ok: boolean }
export type SaveResult = { ok: boolean; saved: boolean }

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    // Accessing localStorage can throw (blocked cookies / some private modes)
    return null
  }
}

function isSessionRecord(v: unknown): v is SessionRecord {
  if (!v || typeof v !== 'object') return false
  const r = v as Record<string, unknown>
  return (
    typeof r.id === 'string' &&
    typeof r.at === 'string' &&
    (r.lang === 'te' || r.lang === 'en') &&
    Array.isArray(r.symptoms) &&
    Array.isArray(r.reasons) &&
    (r.tier === 'emergency' || r.tier === 'urgent' || r.tier === 'nonurgent')
  )
}

/** Single backup slot for unreadable data (overwritten, so health data does not pile up). */
export const BACKUP_KEY = `${HISTORY_KEY}.corrupt`

function backUp(storage: Storage, raw: string): void {
  try {
    storage.setItem(BACKUP_KEY, raw)
  } catch (err) {
    console.warn('[SwasthyaVaani] could not back up unreadable history', err)
  }
}

/**
 * Saved sessions, newest first. Invalid records are dropped individually; the original data is
 * kept in one backup key rather than silently lost. Never throws.
 */
export function loadHistory(storage: Storage | null = defaultStorage()): SessionRecord[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(HISTORY_KEY)
    if (raw === null) return []
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = null
    }
    if (!Array.isArray(parsed)) {
      backUp(storage, raw)
      storage.removeItem(HISTORY_KEY)
      return []
    }
    const valid = parsed.filter(isSessionRecord)
    if (valid.length !== parsed.length) {
      backUp(storage, raw)
      storage.setItem(HISTORY_KEY, JSON.stringify(valid))
    }
    return valid
  } catch (err) {
    console.warn('[SwasthyaVaani] could not read history', err)
    return []
  }
}

/** Removes one session (e.g. an emergency that was misheard). */
export function removeSession(id: string, storage: Storage | null = defaultStorage()): StorageResult {
  if (!storage) return { ok: false }
  try {
    const next = loadHistory(storage).filter((r) => r.id !== id)
    storage.setItem(HISTORY_KEY, JSON.stringify(next))
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

/** Saves a session only when the user consented. Never throws. */
export function saveSession(
  record: SessionRecord,
  consent: boolean | null,
  storage: Storage | null = defaultStorage(),
): SaveResult {
  if (consent !== true) return { ok: true, saved: false }
  if (!storage) return { ok: false, saved: false }
  try {
    const next = [record, ...loadHistory(storage)].slice(0, MAX_SESSIONS)
    storage.setItem(HISTORY_KEY, JSON.stringify(next))
    return { ok: true, saved: true }
  } catch {
    return { ok: false, saved: false }
  }
}

export function saveConsent(storage: Storage | null = defaultStorage()): StorageResult {
  if (!storage) return { ok: false }
  try {
    storage.setItem(CONSENT_KEY, JSON.stringify({ granted: true, at: new Date().toISOString() }))
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

export function storedConsent(storage: Storage | null = defaultStorage()): boolean {
  try {
    const raw = storage?.getItem(CONSENT_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as { granted?: unknown }
    return parsed.granted === true
  } catch {
    return false
  }
}

/** Removes every key starting with our prefix (consent, history, backups). */
export function deleteAllData(storage: Storage | null = defaultStorage()): StorageResult {
  if (!storage) return { ok: false }
  try {
    const ours: string[] = []
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (key?.startsWith(KEY_PREFIX)) ours.push(key)
    }
    ours.forEach((k) => storage.removeItem(k))
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

function newId(): string {
  // randomUUID needs a secure context (https or localhost); fall back otherwise
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function createSessionRecord(state: FlowState, lang: Lang, now: Date = new Date()): SessionRecord | null {
  if (!state.result) return null
  return {
    id: newId(),
    at: now.toISOString(),
    lang,
    patient: state.patient,
    symptoms: [...state.symptoms],
    duration: state.answers.duration ?? null,
    severity: state.answers.severity ?? null,
    tier: state.result.tier,
    reasons: state.result.reasons.map((r) => r.id),
  }
}
