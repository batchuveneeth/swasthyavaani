import { describe, expect, it } from 'vitest'
import { flowReducer, initialFlowState } from '../domain/flow'
import { promptSentences, splitSentences } from './prompts'

describe('splitSentences', () => {
  it('splits Telugu and English text into short sentences', () => {
    expect(splitSentences('నమస్కారం, నేను స్వాస్థ్యవాణి. నేను డాక్టర్‌ని కాను.')).toEqual([
      'నమస్కారం, నేను స్వాస్థ్యవాణి.',
      'నేను డాక్టర్‌ని కాను.',
    ])
  })
})

describe('promptSentences', () => {
  it('greets and asks for consent on the welcome screen', () => {
    const lines = promptSentences(initialFlowState, 'te')
    expect(lines[0]).toContain('నమస్కారం')
    expect(lines.at(-1)).toContain('సేవ్ చేయవచ్చా?')
  })

  it('reads back detected symptoms and duration on confirm', () => {
    const s = flowReducer(
      { ...initialFlowState, step: 'describe', patient: 'self' },
      { type: 'TRANSCRIPT', text: 'రెండు రోజులుగా జ్వరం' },
    )
    expect(promptSentences(s, 'te').join(' ')).toContain('జ్వరం, 2–3 రోజులు. సరేనా?')
    expect(promptSentences(s, 'en').join(' ')).toContain('Fever, 2–3 days. Is that right?')
  })

  it('speaks the tier message and the disclaimer on the result', () => {
    const s = flowReducer(initialFlowState, { type: 'LOAD_DEMO', scenario: 'emergency' })
    const spoken = promptSentences(s, 'te').join(' ')
    expect(spoken).toContain('108')
    expect(spoken).toContain('ఇది రోగ నిర్ధారణ కాదు.')
  })
})
