import { describe, expect, it } from 'vitest'
import { normalize } from './normalize'

const ZWNJ = String.fromCodePoint(0x200c)
const ZWJ = String.fromCodePoint(0x200d)

describe('normalize', () => {
  it('removes zero-width joiners so spellings with and without ZWNJ match', () => {
    expect(normalize(`ఛాతీ${ZWNJ} నొప్పి`)).toBe(normalize('ఛాతీ నొప్పి'))
    expect(normalize(`డాక్టర్${ZWJ}ని`)).toBe('డాక్టర్ని')
  })

  it('applies Unicode NFC so decomposed Telugu vowel signs match composed ones', () => {
    // U+0C46 + U+0C56 is the canonical decomposition of U+0C48 (ై)
    const decomposed = String.fromCodePoint(0x0c2a, 0x0c46, 0x0c56)
    const composed = String.fromCodePoint(0x0c2a, 0x0c48)
    expect(decomposed).not.toBe(composed)
    expect(normalize(decomposed)).toBe(composed)
  })

  it('lowercases Latin text and keeps clause breaks as commas', () => {
    expect(normalize('FEVER. Headache!')).toBe('fever, headache')
  })

  it('collapses whitespace and trims leading/trailing separators', () => {
    expect(normalize('  నాకు   fever  గా ఉంది , ')).toBe('నాకు fever గా ఉంది')
  })

  it('strips quotes and brackets but keeps apostrophes', () => {
    expect(normalize('“I can’t breathe” (now)')).toBe("i can't breathe now")
  })
})
