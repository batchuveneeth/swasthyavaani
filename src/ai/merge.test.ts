import { describe, expect, it } from 'vitest'
import { parseTranscript, type ParseResult } from '../domain/parser'
import { triage } from '../domain/triage'
import type { Answers, SymptomId } from '../domain/types'
import { mergeUnderstanding } from './merge'
import type { AiUnderstanding } from './types'

const rules = (over: Partial<ParseResult> = {}): ParseResult => ({ symptoms: [], negated: [], uncertain: [], ...over })
const ai = (over: Partial<AiUnderstanding> = {}): AiUnderstanding => ({ symptoms: [], ...over })

describe('mergeUnderstanding', () => {
  it('returns the rule result unchanged when AI is unavailable', () => {
    const r = rules({ symptoms: ['fever'], duration: 'today' })
    expect(mergeUnderstanding(r, null)).toEqual({ ...r, aiAdded: [] })
  })

  it('adds symptoms only the AI understood and records them as AI-added', () => {
    const merged = mergeUnderstanding(rules({ symptoms: ['fever'] }), ai({ symptoms: ['chest_pain', 'fever'] }))
    expect(merged.symptoms).toEqual(['fever', 'chest_pain'])
    expect(merged.aiAdded).toEqual(['chest_pain'])
  })

  it('never removes a symptom the rules found, even if the AI left it out', () => {
    const merged = mergeUnderstanding(rules({ symptoms: ['bleeding', 'fever'] }), ai({ symptoms: [] }))
    expect(merged.symptoms).toEqual(['bleeding', 'fever'])
  })

  it('treats an AI "present" over a rule "negated" as present (cautious)', () => {
    const merged = mergeUnderstanding(rules({ negated: ['chest_pain'] }), ai({ symptoms: ['chest_pain'] }))
    expect(merged.symptoms).toEqual(['chest_pain'])
    expect(merged.negated).toEqual([])
  })

  it('keeps rule negations the AI agrees with', () => {
    const merged = mergeUnderstanding(rules({ symptoms: ['fever'], negated: ['chest_pain'] }), ai({ symptoms: ['fever'] }))
    expect(merged.negated).toEqual(['chest_pain'])
  })

  it('takes the longer duration and the higher severity', () => {
    expect(mergeUnderstanding(rules({ duration: 'today', severity: 'severe' }), ai({ duration: 'over3', severity: 'mild' }))).toMatchObject({
      duration: 'over3',
      severity: 'severe',
    })
    expect(mergeUnderstanding(rules(), ai({ duration: 'days2to3' }))).toMatchObject({ duration: 'days2to3' })
    expect(mergeUnderstanding(rules({ severity: 'moderate' }), ai())).toMatchObject({ severity: 'moderate' })
  })

  it('clears "pain, place not said" once the AI names where the pain is', () => {
    const merged = mergeUnderstanding(rules({ uncertain: ['pain'] }), ai({ symptoms: ['stomach_pain'] }))
    expect(merged.uncertain).toEqual([])
  })

  it('keeps "pain, place not said" when the AI only found other symptoms', () => {
    const merged = mergeUnderstanding(rules({ uncertain: ['pain'] }), ai({ symptoms: ['fever'] }))
    expect(merged.uncertain).toEqual(['pain'])
  })

  // Safety property: whatever the AI returns, the merged result is never a less serious pathway.
  it('never lowers the triage tier compared with the rules alone', () => {
    const RANK = { nonurgent: 0, urgent: 1, emergency: 2 } as const
    const transcripts = [
      'నాకు ఛాతీలో నొప్పిగా ఉంది, ఊపిరి ఆడటం లేదు',
      'నాలుగు రోజులుగా జ్వరం, చాలా నీరసంగా ఉంది',
      'నిన్నటి నుంచి కొంచెం జలుబు, తలనొప్పి ఉంది',
      'జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు',
      'పాము కరిచింది',
    ]
    const aiAnswers: AiUnderstanding[] = [
      ai(),
      ai({ symptoms: ['cold'], duration: 'today', severity: 'mild' }),
      ai({ symptoms: ['self_harm'] }),
      ai({ symptoms: ['headache', 'fever'], severity: 'severe' }),
    ]
    const answers: Answers = { breathing: 'no', chestOrDizzy: 'no' }
    for (const text of transcripts) {
      const r = parseTranscript(text)
      const base = triage({ patient: 'self', symptoms: r.symptoms, answers: { ...answers, duration: r.duration ?? 'today', severity: r.severity ?? 'mild' } })
      for (const a of aiAnswers) {
        const m = mergeUnderstanding(r, a)
        const merged = triage({ patient: 'self', symptoms: m.symptoms, answers: { ...answers, duration: m.duration ?? 'today', severity: m.severity ?? 'mild' } })
        expect(RANK[merged.tier], `${text} + ${JSON.stringify(a)}`).toBeGreaterThanOrEqual(RANK[base.tier])
      }
    }
  })

  it('does not mutate its inputs', () => {
    const symptoms: SymptomId[] = ['fever']
    const r = rules({ symptoms })
    mergeUnderstanding(r, ai({ symptoms: ['cough'] }))
    expect(symptoms).toEqual(['fever'])
  })
})
