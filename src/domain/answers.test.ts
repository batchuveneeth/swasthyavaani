import { describe, expect, it } from 'vitest'
import {
  interpretDuration,
  interpretPainLocation,
  interpretPatient,
  interpretRedFlagAnswer,
  interpretSeverity,
  interpretYesNo,
  isReplayCommand,
} from './answers'

describe('interpretYesNo', () => {
  it.each([
    ['అవును', 'yes'],
    ['అవునండి', 'yes'],
    ['సరే', 'yes'],
    ['yes', 'yes'],
    ['ok', 'yes'],
    ['ఉంది', 'yes'],
    ['కాదు', 'no'],
    ['వద్దు', 'no'],
    ['లేదు', 'no'],
    ['no', 'no'],
    ['తెలియదు', 'unknown'],
    ["I don't know", 'unknown'],
    ['not sure', 'unknown'],
  ])('%s → %s', (text, expected) => {
    expect(interpretYesNo(text)).toBe(expected)
  })

  it('returns null for unrelated or contradictory speech', () => {
    expect(interpretYesNo('హాస్పిటల్')).toBeNull()
    expect(interpretYesNo('అవును లేదు')).toBeNull()
    expect(interpretYesNo('')).toBeNull()
  })
})

describe('interpretRedFlagAnswer (breathing / chest questions)', () => {
  it.each([
    ['ఊపిరి ఆడటం లేదు', 'yes'], // the emergency idiom contains "లేదు" but means YES
    ['ఊపిరి ఆడడం లేదు', 'yes'],
    ['not able to breathe', 'yes'],
    ['ఛాతీలో నొప్పిగా ఉంది', 'yes'],
    ['లేదు', 'no'],
    ['అవును', 'yes'],
    ['తెలియదు', 'unknown'],
  ])('%s → %s', (text, expected) => {
    expect(interpretRedFlagAnswer(text)).toBe(expected)
  })
})

describe('interpretPatient', () => {
  it.each([
    ['నాకు', 'self'],
    ['మా అమ్మకి', 'elderly'],
    ['పెద్దవారికి', 'elderly'],
    ['మా అమ్మాయికి', 'child'],
    ['పిల్లలకు', 'child'],
    ['my son', 'child'],
    ['గర్భిణీ స్త్రీకి', 'pregnant'],
    ['నా భార్య గర్భవతి', 'pregnant'],
  ])('%s → %s', (text, expected) => {
    expect(interpretPatient(text)).toBe(expected)
  })

  it('returns null when nobody is recognised', () => {
    expect(interpretPatient('ఏమో')).toBeNull()
  })
})

describe('interpretDuration / interpretSeverity', () => {
  it('maps spoken duration options', () => {
    expect(interpretDuration('ఈరోజు')).toBe('today')
    expect(interpretDuration('రెండు మూడు రోజులు')).toBe('days2to3')
    expect(interpretDuration('మూడు రోజులకు పైగా')).toBe('over3')
    expect(interpretDuration('తెలియదు')).toBe('unknown')
    expect(interpretDuration('ఏమో')).toBeNull()
  })

  it('maps spoken severity options', () => {
    expect(interpretSeverity('తక్కువ')).toBe('mild')
    expect(interpretSeverity('మధ్యస్థం')).toBe('moderate')
    expect(interpretSeverity('ఎక్కువ')).toBe('severe')
    expect(interpretSeverity('తెలియదు')).toBe('unknown')
    expect(interpretSeverity('ఏమో')).toBeNull()
  })
})

describe('interpretPainLocation', () => {
  it.each([
    ['తలలో', 'headache'],
    ['కడుపులో', 'stomach_pain'],
    ['పొట్ట', 'stomach_pain'],
    ['ఛాతీలో', 'chest_pain'],
    ['గుండె దగ్గర', 'chest_pain'],
    ['ఒళ్ళంతా', 'body_pain'],
    ['chest', 'chest_pain'],
  ])('%s → %s', (text, expected) => {
    expect(interpretPainLocation(text)).toBe(expected)
  })

  it('returns null when no body part is recognised', () => {
    expect(interpretPainLocation('ఏమో')).toBeNull()
  })
})

describe('isReplayCommand', () => {
  it('recognises requests to repeat', () => {
    expect(isReplayCommand('మళ్లీ చెప్పు')).toBe(true)
    expect(isReplayCommand('మళ్ళీ చెప్పండి')).toBe(true)
    expect(isReplayCommand('repeat please')).toBe(true)
    expect(isReplayCommand('సరే')).toBe(false)
  })
})
