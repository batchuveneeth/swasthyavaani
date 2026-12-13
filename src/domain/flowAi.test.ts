import { describe, expect, it } from 'vitest'
import { flowReducer, initialFlowState, type FlowEvent, type FlowState } from './flow'

function run(events: FlowEvent[], start: FlowState = initialFlowState): FlowState {
  return events.reduce(flowReducer, start)
}

const toDescribe: FlowEvent[] = [
  { type: 'START' },
  { type: 'PATIENT', patient: 'self' },
]
describe('flow: AI understanding (advisory, escalate-only)', () => {
  const elephant = 'ఎడమ చెయ్యి లాగుతోంది, ఛాతీ మీద ఏనుగు కూర్చున్నట్టు ఉంది'

  it('without AI, a description the word list misses is "not understood"', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: elephant }])
    expect(s.notice).toBe('notUnderstood')
    expect(s.step).toBe('describe')
  })

  it('an emergency sign only the AI understood goes straight to the emergency result', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: elephant, ai: { symptoms: ['chest_pain'] } }])
    expect(s.step).toBe('result')
    expect(s.result?.tier).toBe('emergency')
    expect(s.aiSymptoms).toEqual(['chest_pain'])
    expect(s.emergencyFromTranscript).toBe(true)
  })

  it('adds AI-understood symptoms to the rule ones and marks them for confirmation', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'జ్వరం, ఒంట్లో అసలు సత్తువ లేదు', ai: { symptoms: ['fever', 'weakness'], duration: 'over3' } }])
    expect(s.step).toBe('confirm')
    expect(s.symptoms).toEqual(['fever', 'weakness'])
    expect(s.aiSymptoms).toEqual(['weakness'])
    expect(s.answers.duration).toBe('over3')
  })

  it('a failed AI call falls back to the rules silently, in the same screen', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'రెండు రోజులుగా జ్వరం', ai: null }])
    expect(s.step).toBe('confirm')
    expect(s.notice).toBeNull()
    expect(s.aiSymptoms).toEqual([])
  })

  it('a failed AI call with nothing understood still says "not understood"', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: elephant, ai: null }])
    expect(s.notice).toBe('notUnderstood')
  })

  it('the AI demo reaches the emergency pathway only with the AI result', () => {
    expect(flowReducer(initialFlowState, { type: 'LOAD_DEMO', scenario: 'ai' }).notice).toBe('notUnderstood')
    const s = flowReducer(initialFlowState, { type: 'LOAD_DEMO', scenario: 'ai', ai: { symptoms: ['chest_pain'] } })
    expect(s.result?.tier).toBe('emergency')
  })

  it('restart and back-to-describe clear AI marks', () => {
    const s1 = run([...toDescribe, { type: 'TRANSCRIPT', text: elephant, ai: { symptoms: ['chest_pain'] } }])
    expect(flowReducer(s1, { type: 'BACK_TO_DESCRIBE' }).aiSymptoms).toEqual([])
    expect(flowReducer(s1, { type: 'RESTART' }).aiSymptoms).toEqual([])
  })
})

describe('flow: AI assessment on the result (rules are the floor)', () => {
  const toResult: FlowEvent[] = [
    ...toDescribe,
    { type: 'TRANSCRIPT', text: 'రెండు రోజులుగా జ్వరం' },
    { type: 'CONFIRM', ok: true },
    { type: 'ANSWER', question: 'breathing', value: 'no' },
    { type: 'ANSWER', question: 'chestOrDizzy', value: 'no' },
    { type: 'ANSWER', question: 'severity', value: 'mild' },
  ]

  it('reaches a rules result first', () => {
    const s = run(toResult)
    expect(s.step).toBe('result')
    expect(s.result?.tier).toBe('nonurgent')
    expect(s.aiMessage).toBeNull()
  })

  it('the AI can raise the pathway and its guidance is shown', () => {
    const s = run([...toResult, { type: 'AI_ASSESSMENT', tier: 'urgent', message: 'ఈరోజే PHCలో డాక్టర్‌ను కలవండి.' }])
    expect(s.result?.tier).toBe('urgent')
    expect(s.result?.reasons[0]).toEqual({ id: 'ai.raised' })
    expect(s.aiMessage).toBe('ఈరోజే PHCలో డాక్టర్‌ను కలవండి.')
  })

  it('the AI can never lower the rules pathway, and its lower-level guidance is dropped', () => {
    const urgent = run([...toResult.slice(0, -1), { type: 'ANSWER', question: 'severity', value: 'severe' }])
    expect(urgent.result?.tier).toBe('urgent')
    const s = flowReducer(urgent, { type: 'AI_ASSESSMENT', tier: 'nonurgent', message: 'Rest at home.' })
    expect(s.result).toBe(urgent.result)
    expect(s.aiMessage).toBeNull()
  })

  it('same pathway: keeps the rules result and shows the AI guidance', () => {
    const base = run(toResult)
    const s = flowReducer(base, { type: 'AI_ASSESSMENT', tier: 'nonurgent', message: 'Rest and drink water.' })
    expect(s.result).toBe(base.result)
    expect(s.aiMessage).toBe('Rest and drink water.')
  })

  it('is ignored outside the result screen and cleared on restart', () => {
    expect(flowReducer(initialFlowState, { type: 'AI_ASSESSMENT', tier: 'emergency', message: 'Call 108' })).toBe(initialFlowState)
    const s = run([...toResult, { type: 'AI_ASSESSMENT', tier: 'nonurgent', message: 'Rest.' }, { type: 'RESTART' }])
    expect(s.aiMessage).toBeNull()
  })
})
