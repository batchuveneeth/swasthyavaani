import { describe, expect, it } from 'vitest'
import { triage, type TriageInput } from './triage'

const base: TriageInput = {
  patient: 'self',
  symptoms: ['headache'],
  answers: { breathing: 'no', chestOrDizzy: 'no', duration: 'today', severity: 'mild' },
}

function withAnswers(answers: Partial<TriageInput['answers']>): TriageInput {
  return { ...base, answers: { ...base.answers, ...answers } }
}

describe('triage: emergency', () => {
  it('returns emergency for an emergency symptom, with that symptom as the reason', () => {
    const r = triage({ ...base, symptoms: ['fever', 'chest_pain'] })
    expect(r.tier).toBe('emergency')
    expect(r.reasons).toContainEqual({ id: 'emergency.symptom', symptom: 'chest_pain' })
  })

  it.each([
    [{ breathing: 'yes' as const }, 'emergency.breathing_yes'],
    [{ breathing: 'unknown' as const }, 'emergency.breathing_unknown'],
    [{ chestOrDizzy: 'yes' as const }, 'emergency.chest_yes'],
    [{ chestOrDizzy: 'unknown' as const }, 'emergency.chest_unknown'],
  ])('answers %o → emergency (%s)', (answers, reason) => {
    const r = triage(withAnswers(answers))
    expect(r.tier).toBe('emergency')
    expect(r.reasons.map((x) => x.id)).toContain(reason)
  })

  it('does not treat unanswered questions as cautious answers', () => {
    const r = triage({ patient: 'self', symptoms: ['cough'], answers: {} })
    expect(r.tier).not.toBe('emergency')
  })

  it('emergency wins over urgent conditions', () => {
    const r = triage({ ...withAnswers({ severity: 'severe' }), symptoms: ['snake_bite'] })
    expect(r.tier).toBe('emergency')
    expect(r.reasons.every((x) => x.id.startsWith('emergency'))).toBe(true)
  })
})

describe('triage: urgent', () => {
  it.each([
    [{ severity: 'severe' as const }, 'urgent.severity_severe'],
    [{ severity: 'unknown' as const }, 'urgent.severity_unknown'],
    [{ duration: 'over3' as const }, 'urgent.duration_over3'],
    [{ duration: 'unknown' as const }, 'urgent.duration_unknown'],
  ])('answers %o → urgent (%s)', (answers, reason) => {
    const r = triage(withAnswers(answers))
    expect(r.tier).toBe('urgent')
    expect(r.reasons.map((x) => x.id)).toContain(reason)
  })

  it('vomiting or diarrhoea with weakness is urgent', () => {
    expect(triage({ ...base, symptoms: ['vomiting', 'weakness'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['diarrhoea', 'weakness'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['vomiting'] }).tier).toBe('nonurgent')
  })

  it('fever in a child or pregnant woman is urgent; a mild fever in an adult is not', () => {
    expect(triage({ ...base, patient: 'child', symptoms: ['fever'] }).tier).toBe('urgent')
    expect(triage({ ...base, patient: 'pregnant', symptoms: ['fever'] }).tier).toBe('urgent')
    expect(triage({ ...base, patient: 'self', symptoms: ['fever'] }).tier).toBe('nonurgent')
  })

  it.each([
    ['pregnant', ['headache'], 'urgent.pregnancy_warning'],
    ['pregnant', ['stomach_pain'], 'urgent.pregnancy_warning'],
    ['child', ['diarrhoea'], 'urgent.child_dehydration'],
    ['child', ['vomiting'], 'urgent.child_dehydration'],
    ['self', ['injury', 'vomiting'], 'urgent.injury_warning'],
    ['self', ['injury', 'headache'], 'urgent.injury_warning'],
    ['elderly', ['fever'], 'urgent.elderly_fever'],
  ] as const)('%s with %o → urgent (%s)', (patient, symptoms, reason) => {
    const r = triage({ ...base, patient, symptoms })
    expect(r.tier).toBe('urgent')
    expect(r.reasons.map((x) => x.id)).toContain(reason)
  })

  it('collects every matching urgent reason', () => {
    const r = triage({ ...withAnswers({ duration: 'over3', severity: 'severe' }), patient: 'child', symptoms: ['fever'] })
    expect(r.reasons.map((x) => x.id)).toEqual([
      'urgent.severity_severe',
      'urgent.duration_over3',
      'urgent.fever_vulnerable',
    ])
  })
})

describe('triage: non-urgent', () => {
  it('mild, short, no red flags → non-urgent with the default reason', () => {
    const r = triage(base)
    expect(r.tier).toBe('nonurgent')
    expect(r.reasons).toEqual([{ id: 'nonurgent.default' }])
  })
})
