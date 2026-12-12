import { describe, expect, it } from 'vitest'
import { flowReducer, initialFlowState, type FlowEvent, type FlowState } from './flow'

function run(events: FlowEvent[], start: FlowState = initialFlowState): FlowState {
  return events.reduce(flowReducer, start)
}

const toDescribe: FlowEvent[] = [
  { type: 'CONSENT', granted: false },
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

  it('shows a notice when the AI call failed but the rules understood something', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'రెండు రోజులుగా జ్వరం', ai: null }])
    expect(s.step).toBe('confirm')
    expect(s.notice).toBe('aiFallback')
    expect(s.aiSymptoms).toEqual([])
  })

  it('a failed AI call with nothing understood still says "not understood"', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: elephant, ai: null }])
    expect(s.notice).toBe('notUnderstood')
  })

  it('removing an AI symptom on the confirm screen drops its AI mark too', () => {
    const s = run([
      ...toDescribe,
      { type: 'TRANSCRIPT', text: 'జ్వరం', ai: { symptoms: ['fever', 'weakness'] } },
      { type: 'REMOVE_SYMPTOM', symptom: 'weakness' },
    ])
    expect(s.symptoms).toEqual(['fever'])
    expect(s.aiSymptoms).toEqual([])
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
