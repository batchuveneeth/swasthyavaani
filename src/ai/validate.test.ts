import { describe, expect, it } from 'vitest'
import { parseExplainRequest, parseUnderstandRequest, parseUnderstanding } from './validate'

describe('parseUnderstanding (AI output → trusted shape)', () => {
  it('accepts known symptom IDs and buckets', () => {
    expect(parseUnderstanding({ symptoms: ['fever', 'cough'], duration: 'over3', severity: 'severe' })).toEqual({
      symptoms: ['fever', 'cough'],
      duration: 'over3',
      severity: 'severe',
    })
  })

  it('drops unknown symptom IDs and duplicates instead of failing', () => {
    expect(parseUnderstanding({ symptoms: ['fever', 'dengue', 'fever', 42], duration: 'not_mentioned', severity: 'not_mentioned' })).toEqual({
      symptoms: ['fever'],
    })
  })

  it('ignores invalid duration / severity values', () => {
    expect(parseUnderstanding({ symptoms: [], duration: 'forever', severity: 'meh' })).toEqual({ symptoms: [] })
  })

  it('rejects anything that is not the expected object', () => {
    expect(parseUnderstanding(null)).toBeNull()
    expect(parseUnderstanding('fever')).toBeNull()
    expect(parseUnderstanding({ symptoms: 'fever' })).toBeNull()
    expect(parseUnderstanding([])).toBeNull()
  })
})

describe('parseUnderstandRequest', () => {
  it('accepts a transcript and a known patient', () => {
    expect(parseUnderstandRequest({ transcript: ' జ్వరం ', patient: 'child' })).toEqual({ transcript: 'జ్వరం', patient: 'child' })
    expect(parseUnderstandRequest({ transcript: 'fever', patient: null })).toEqual({ transcript: 'fever', patient: null })
  })

  it('rejects empty, overlong or malformed input', () => {
    expect(parseUnderstandRequest({ transcript: '   ', patient: null })).toBeNull()
    expect(parseUnderstandRequest({ transcript: 'a'.repeat(601), patient: null })).toBeNull()
    expect(parseUnderstandRequest({ transcript: 'fever', patient: 'alien' })).toBeNull()
    expect(parseUnderstandRequest({ patient: null })).toBeNull()
    expect(parseUnderstandRequest(undefined)).toBeNull()
  })
})

describe('parseExplainRequest', () => {
  const valid = {
    tier: 'urgent',
    reasons: [{ id: 'urgent.duration_over3' }, { id: 'emergency.symptom', symptom: 'chest_pain' }],
    symptoms: ['fever'],
    patient: 'elderly',
    lang: 'te',
  }

  it('accepts a structured result', () => {
    expect(parseExplainRequest(valid)).toEqual(valid)
  })

  it('rejects unknown tiers, reasons, symptoms or languages', () => {
    expect(parseExplainRequest({ ...valid, tier: 'mild' })).toBeNull()
    expect(parseExplainRequest({ ...valid, reasons: [{ id: 'made.up' }] })).toBeNull()
    expect(parseExplainRequest({ ...valid, symptoms: ['dengue'] })).toBeNull()
    expect(parseExplainRequest({ ...valid, lang: 'hi' })).toBeNull()
    expect(parseExplainRequest({ ...valid, reasons: 'x' })).toBeNull()
  })
})
