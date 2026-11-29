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

  it.each(['vomiting_blood', 'allergic_swelling', 'sudden_severe_headache'] as const)(
    '%s is an emergency symptom',
    (symptom) => {
      const r = triage({ ...base, symptoms: [symptom] })
      expect(r.tier).toBe('emergency')
      expect(r.reasons).toContainEqual({ id: 'emergency.symptom', symptom })
    },
  )

  it('fever with neck stiffness is emergency, but either alone is not', () => {
    expect(triage({ ...base, symptoms: ['fever', 'neck_stiffness'] }).tier).toBe('emergency')
    expect(triage({ ...base, symptoms: ['fever', 'neck_stiffness'] }).reasons).toContainEqual({
      id: 'emergency.fever_neck_stiffness',
    })
    expect(triage({ ...base, symptoms: ['fever'] }).tier).toBe('nonurgent')
    expect(triage({ ...base, symptoms: ['neck_stiffness'] }).tier).toBe('nonurgent')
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

  it('high BP with headache, or in pregnancy, is urgent; high BP alone is not', () => {
    expect(triage({ ...base, symptoms: ['high_bp', 'headache'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['high_bp', 'headache'] }).reasons.map((x) => x.id)).toContain('urgent.bp_warning')
    expect(triage({ ...base, patient: 'pregnant', symptoms: ['high_bp'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['high_bp'] }).tier).toBe('nonurgent')
  })

  it('fever with a rash is urgent; fever and neck stiffness is already emergency', () => {
    expect(triage({ ...base, symptoms: ['fever', 'rash'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['fever', 'rash'] }).reasons.map((x) => x.id)).toContain('urgent.fever_rash')
    expect(triage({ ...base, symptoms: ['rash'] }).tier).toBe('nonurgent')
    expect(triage({ ...base, symptoms: ['fever', 'rash', 'neck_stiffness'] }).tier).toBe('emergency')
  })

  it('dehydration is urgent in a child or elderly person, or with vomiting/diarrhoea', () => {
    expect(triage({ ...base, patient: 'child', symptoms: ['dehydration'] }).tier).toBe('urgent')
    expect(triage({ ...base, patient: 'elderly', symptoms: ['dehydration'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['vomiting', 'dehydration'] }).tier).toBe('urgent')
    expect(triage({ ...base, symptoms: ['dehydration'] }).tier).toBe('nonurgent')
    expect(triage({ ...base, patient: 'child', symptoms: ['dehydration'] }).reasons.map((x) => x.id)).toContain(
      'urgent.dehydration_risk',
    )
  })

  it('an injury in an elderly person is urgent even without vomiting or headache', () => {
    const r = triage({ ...base, patient: 'elderly', symptoms: ['injury'] })
    expect(r.tier).toBe('urgent')
    expect(r.reasons.map((x) => x.id)).toContain('urgent.elderly_injury')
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
