import { beforeEach, describe, expect, it } from 'vitest'
import {
  BACKUP_KEY,
  HISTORY_KEY,
  removeSession,
  MAX_SESSIONS,
  deleteAllData,
  loadHistory,
  saveConsent,
  saveSession,
  storedConsent,
  type SessionRecord,
} from './history'

function record(id: string): SessionRecord {
  return {
    id,
    at: '2026-11-28T10:00:00.000Z',
    lang: 'te',
    patient: 'self',
    symptoms: ['fever'],
    duration: 'today',
    severity: 'mild',
    tier: 'nonurgent',
    reasons: ['nonurgent.default'],
  }
}

describe('history storage', () => {
  beforeEach(() => localStorage.clear())

  it('writes nothing without consent', () => {
    expect(saveSession(record('a'), false)).toEqual({ ok: true, saved: false })
    expect(saveSession(record('a'), null)).toEqual({ ok: true, saved: false })
    expect(localStorage.length).toBe(0)
  })

  it('saves sessions newest first after consent', () => {
    saveSession(record('a'), true)
    saveSession(record('b'), true)
    expect(loadHistory().map((r) => r.id)).toEqual(['b', 'a'])
  })

  it(`keeps at most ${MAX_SESSIONS} sessions`, () => {
    for (let i = 0; i < MAX_SESSIONS + 5; i++) saveSession(record(String(i)), true)
    const ids = loadHistory().map((r) => r.id)
    expect(ids).toHaveLength(MAX_SESSIONS)
    expect(ids[0]).toBe(String(MAX_SESSIONS + 4))
  })

  it('backs up corrupt data instead of silently dropping it (one backup key only)', () => {
    localStorage.setItem(HISTORY_KEY, '{not json')
    expect(loadHistory()).toEqual([])
    localStorage.setItem(HISTORY_KEY, '{still not json')
    expect(loadHistory()).toEqual([])
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{still not json')
    expect(Object.keys(localStorage).filter((k) => k.startsWith(HISTORY_KEY))).toEqual([BACKUP_KEY])
  })

  it('keeps valid records when only some are invalid', () => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([record('good'), { broken: true }]))
    expect(loadHistory().map((r) => r.id)).toEqual(['good'])
    expect(localStorage.getItem(BACKUP_KEY)).toContain('broken')
  })

  it('removes a single session', () => {
    saveSession(record('a'), true)
    saveSession(record('b'), true)
    expect(removeSession('b')).toEqual({ ok: true })
    expect(loadHistory().map((r) => r.id)).toEqual(['a'])
  })

  it('stores and reads consent', () => {
    expect(storedConsent()).toBe(false)
    saveConsent()
    expect(storedConsent()).toBe(true)
  })

  it('"Delete my data" removes only SwasthyaVaani keys', () => {
    localStorage.setItem('other.app', 'keep')
    saveConsent()
    saveSession(record('a'), true)
    expect(deleteAllData()).toEqual({ ok: true })
    expect(Object.keys(localStorage)).toEqual(['other.app'])
  })

  it('reports failure when storage throws (e.g. private mode or full)', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => undefined,
      key: () => null,
      length: 0,
      clear: () => undefined,
    } as Storage
    expect(saveSession(record('a'), true, broken)).toEqual({ ok: false, saved: false })
  })
})
