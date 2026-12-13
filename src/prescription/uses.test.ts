import { describe, expect, it } from 'vitest'
import { summarySentence, usualUse } from './uses'
import type { ConfirmedPrescription } from './types'

describe('usualUse', () => {
  it.each([
    ['Paracetamol', 'fever'],
    ['Tab. Dolo-650 mg', 'fever'],
    ['T. Hifenac-P', 'swelling'],
    ['Pan 40', 'acidity'],
    ['Pan-D', 'acidity'],
    ['Amoxyclav 625', 'bacteria'],
    ['Telma-H', 'blood pressure'],
    ['Glycomet SR 500mg', 'sugar'],
    ['Foracort 200', 'breathing'],
    ['Montek LC', 'allergy'],
  ])('knows %s', (name, use) => {
    expect(usualUse(name, 'en')).toContain(use)
    expect(usualUse(name, 'te')).toMatch(/[ఀ-౿]/)
  })

  it.each(['shosx', 'UNREADABLE', '2 puffs', 'Ciplox-D', 'Panadol X', 'Dolonex', 'Advice: CXR PA view 3) Amoxyclav 625', ''])('does not guess at "%s"', (name) => {
    expect(usualUse(name, 'en')).toBeNull()
  })
})

describe('summarySentence', () => {
  const rx = (names: string[], diagnosis: string | null) => ({ diagnosis, medicines: names.map((name) => ({ name })) }) as unknown as ConfirmedPrescription

  it('reads the problem the doctor wrote', () => {
    expect(summarySentence(rx(['Dolo 650'], 'Viral fever'), 'en')).toBe('About your problem, the doctor wrote: Viral fever.')
  })

  it('lists usual uses once and never names an illness for the person', () => {
    const text = summarySentence(rx(['Dolo 650', 'Paracetamol', 'Pan 40'], null), 'en')
    expect(text.match(/fever/g)).toHaveLength(1)
    expect(text).toContain('acidity')
    expect(text).toContain('ask your doctor')
    expect(text).not.toMatch(/you (may |probably )?have|suffering/i)
  })
})
