import { describe, expect, it } from 'vitest'
import { checkExplanation } from './guard'

describe('checkExplanation (blocks AI text that could mislead)', () => {
  it('allows a short symptom-based explanation', () => {
    const text = 'Your fever has lasted more than three days, so a doctor should see you within 24 hours.'
    expect(checkExplanation(text)).toEqual({ ok: true, text })
  })

  it('allows a Telugu explanation', () => {
    const text = 'ఛాతీ నొప్పి ప్రమాద సూచన కావచ్చు. వెంటనే 108కి కాల్ చేయండి.'
    expect(checkExplanation(text)).toEqual({ ok: true, text })
  })

  it('trims whitespace', () => {
    expect(checkExplanation('  Please see a doctor today.  ')).toEqual({ ok: true, text: 'Please see a doctor today.' })
  })

  it.each([
    ['You have dengue.', 'diagnosis'],
    ['You may have an infection.', 'diagnosis'],
    ['This looks like a heart attack.', 'diagnosis'],
    ['Diagnosis: viral fever', 'diagnosis'],
    ['మీకు టైఫాయిడ్ ఉండవచ్చు.', 'diagnosis'],
    ['ఇది ఇన్ఫెక్షన్ కావచ్చు.', 'diagnosis'],
    ['Take paracetamol 500 mg.', 'treatment'],
    ['ఒక మాత్ర వేసుకోండి.', 'treatment'],
    ['Nothing to worry about, it is not serious.', 'reassurance'],
    ['No need to see a doctor.', 'reassurance'],
    ['భయపడాల్సిన అవసరం లేదు.', 'reassurance'],
  ])('blocks %s (%s)', (text, reason) => {
    expect(checkExplanation(text)).toEqual({ ok: false, reason })
  })

  it('blocks empty and overlong text', () => {
    expect(checkExplanation('   ')).toEqual({ ok: false, reason: 'length' })
    expect(checkExplanation('a'.repeat(701))).toEqual({ ok: false, reason: 'length' })
  })

  it('blocks links and markup', () => {
    expect(checkExplanation('See https://example.com for more.')).toEqual({ ok: false, reason: 'markup' })
    expect(checkExplanation('<b>Go now</b>')).toEqual({ ok: false, reason: 'markup' })
  })
})
