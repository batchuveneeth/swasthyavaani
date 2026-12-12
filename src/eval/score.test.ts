import { describe, expect, it } from 'vitest'
import { mergeUnderstanding } from '../ai/merge'
import { SYMPTOM_BY_ID } from '../domain/symptoms'
import { parseTranscript } from '../domain/parser'
import { CASES } from './cases'
import { expectedOutcome, formatReport, predictedOutcome, scoreCase, summarise, type EvalCase } from './score'

const chest: EvalCase = { id: 'x1', kind: 'dialect', patient: 'self', text: 'ఛాతీ మీద ఏనుగు', english: 'elephant on chest', expect: ['chest_pain'] }

describe('eval scoring', () => {
  it('derives the expected pathway from the labelled symptoms using the app rules', () => {
    expect(expectedOutcome(chest)).toBe('emergency')
    expect(expectedOutcome({ ...chest, expect: ['cough'], expectDuration: 'over3' })).toBe('urgent')
    expect(expectedOutcome({ ...chest, expect: ['cold'] })).toBe('nonurgent')
  })

  it('treats "nothing recognised" as not understood, like the app', () => {
    expect(predictedOutcome('self', { symptoms: [], negated: [], uncertain: [] })).toBe('not_understood')
  })

  it('counts a not-understood emergency as under-triage', () => {
    const s = scoreCase(chest, { symptoms: [], negated: [], uncertain: [] })
    expect(s).toMatchObject({ predicted: 'not_understood', correct: false, under: true, over: false, misses: ['chest_pain'] })
  })

  it('scores a correct AI-assisted result', () => {
    const merged = mergeUnderstanding({ symptoms: [], negated: [], uncertain: [] }, { symptoms: ['chest_pain'] })
    expect(scoreCase(chest, merged)).toMatchObject({ predicted: 'emergency', correct: true, hits: 1, extras: [] })
  })

  it('flags false alarms as over-triage', () => {
    const s = scoreCase({ ...chest, expect: ['cold'] }, { symptoms: ['cold', 'chest_pain'], negated: [], uncertain: [] })
    expect(s).toMatchObject({ over: true, extras: ['chest_pain'] })
  })

  it('summarises and formats a report', () => {
    const scores = [scoreCase(chest, { symptoms: ['chest_pain'], negated: [], uncertain: [] }), scoreCase({ ...chest, id: 'x2' }, { symptoms: [], negated: [], uncertain: [] })]
    const sum = summarise(scores, [chest, { ...chest, id: 'x2' }])
    expect(sum).toMatchObject({ cases: 2, correct: 1, emergencies: 2, emergenciesCaught: 1, under: 1, notUnderstood: 1, symptomRecall: 0.5 })
    const md = formatReport({ rules: sum, hybrid: null, model: null, aiFailures: 0, date: '2026-12-10', rows: [] })
    expect(md).toContain('| Emergencies caught | 1/2 (50%) | — |')
  })
})

describe('eval test set', () => {
  it('has unique IDs and only known symptoms', () => {
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length)
    for (const c of CASES) {
      expect(c.expect.length, c.id).toBeGreaterThan(0)
      for (const s of c.expect) expect(SYMPTOM_BY_ID[s], `${c.id}: ${s}`).toBeDefined()
    }
  })

  it('covers every pathway and includes emergencies the rules alone miss', () => {
    const tiers = new Set(CASES.map(expectedOutcome))
    expect(tiers).toEqual(new Set(['emergency', 'urgent', 'nonurgent']))
    const missedByRules = CASES.filter((c) => expectedOutcome(c) === 'emergency' && scoreCase(c, parseTranscript(c.text)).under)
    expect(missedByRules.length).toBeGreaterThan(0)
  })
})
