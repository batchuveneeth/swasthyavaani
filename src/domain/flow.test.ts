import { describe, expect, it } from 'vitest'
import { flowReducer, initialFlowState, type FlowEvent, type FlowState } from './flow'

function run(events: FlowEvent[], start: FlowState = initialFlowState): FlowState {
  return events.reduce(flowReducer, start)
}

const toDescribe: FlowEvent[] = [
  { type: 'CONSENT', granted: false },
  { type: 'PATIENT', patient: 'self' },
]

describe('flow: opening steps', () => {
  it('starts at welcome and moves through consent and who', () => {
    expect(initialFlowState.step).toBe('welcome')
    const s1 = run([{ type: 'CONSENT', granted: true }])
    expect(s1.step).toBe('who')
    expect(s1.consent).toBe(true)
    const s2 = flowReducer(s1, { type: 'PATIENT', patient: 'child' })
    expect(s2.step).toBe('describe')
    expect(s2.patient).toBe('child')
  })
})

describe('flow: describe and confirm', () => {
  it('parses a transcript and goes to confirm with symptoms and duration', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'రెండు రోజులుగా జ్వరం' }])
    expect(s.step).toBe('confirm')
    expect(s.symptoms).toEqual(['fever'])
    expect(s.answers.duration).toBe('days2to3')
  })

  it('jumps straight to an emergency result when the transcript has an emergency sign', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'ఛాతీలో నొప్పిగా ఉంది' }])
    expect(s.step).toBe('result')
    expect(s.result?.tier).toBe('emergency')
    expect(s.emergencyFromTranscript).toBe(true)
  })

  it('stays on describe with a notice and counts a failure when nothing is understood', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'ఏమో తెలీదు' }])
    expect(s.step).toBe('describe')
    expect(s.notice).toBe('notUnderstood')
    expect(s.failures).toBe(1)
  })

  it('confirm "no" returns to describe and keeps the transcript for editing', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'జ్వరం' }, { type: 'CONFIRM', ok: false }])
    expect(s.step).toBe('describe')
    expect(s.transcript).toBe('జ్వరం')
  })

  it('removing every symptom chip and confirming returns to describe', () => {
    const s = run([
      ...toDescribe,
      { type: 'TRANSCRIPT', text: 'జ్వరం' },
      { type: 'REMOVE_SYMPTOM', symptom: 'fever' },
      { type: 'CONFIRM', ok: true },
    ])
    expect(s.step).toBe('describe')
    expect(s.notice).toBe('notUnderstood')
  })

  it('a transcript with only a negated red-flag symptom still continues (questions will ask it)', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'ఛాతీ నొప్పి లేదు' }])
    expect(s.step).toBe('confirm')
    expect(s.negated).toEqual(['chest_pain'])
    const s2 = flowReducer(s, { type: 'CONFIRM', ok: true })
    expect(s2.step).toBe('followup')
    expect(s2.question).toBe('breathing')
  })

  it('latches the icon grid once shown, until restart', () => {
    const s1 = run([...toDescribe, { type: 'TRANSCRIPT', text: 'ఏమో' }])
    expect(s1.showGrid).toBe(true)
    const s2 = flowReducer(s1, { type: 'NOTICE', notice: 'silence' })
    expect(s2.showGrid).toBe(true)
    expect(flowReducer(s2, { type: 'RESTART' }).showGrid).toBe(false)
    const s3 = run([...toDescribe, { type: 'SHOW_GRID' }])
    expect(s3.showGrid).toBe(true)
  })

  it('shows the grid after three failures', () => {
    const fail = { type: 'FAILURE', notice: 'noise' } as const
    expect(run([...toDescribe, fail, fail]).showGrid).toBe(false)
    expect(run([...toDescribe, fail, fail, fail]).showGrid).toBe(true)
  })

  it('a tapped icon from the grid goes to confirm with that symptom', () => {
    const s = run([...toDescribe, { type: 'TAP_SYMPTOM', symptom: 'cough' }])
    expect(s.step).toBe('confirm')
    expect(s.symptoms).toEqual(['cough'])
  })

  it('asks where the pain is when pain is generic, then continues', () => {
    const s1 = run([...toDescribe, { type: 'TRANSCRIPT', text: 'నొప్పిగా ఉంది' }, { type: 'CONFIRM', ok: true }])
    expect(s1.step).toBe('clarify')
    const s2 = flowReducer(s1, { type: 'CLARIFY', symptom: 'stomach_pain' })
    expect(s2.symptoms).toEqual(['stomach_pain'])
    expect(s2.step).toBe('followup')
    const s3 = flowReducer(s1, { type: 'CLARIFY', symptom: 'chest_pain' })
    expect(s3.result?.tier).toBe('emergency')
  })
})

describe('flow: follow-up questions', () => {
  const confirmed: FlowEvent[] = [
    { type: 'CONSENT', granted: false },
    { type: 'PATIENT', patient: 'child' },
    { type: 'TRANSCRIPT', text: 'రెండు రోజులుగా జ్వరం' },
    { type: 'CONFIRM', ok: true },
  ]

  it('asks breathing, then chest/dizziness, skips the known duration, then severity', () => {
    const s1 = run(confirmed)
    expect(s1.step).toBe('followup')
    expect(s1.question).toBe('breathing')
    const s2 = flowReducer(s1, { type: 'ANSWER', question: 'breathing', value: 'no' })
    expect(s2.question).toBe('chestOrDizzy')
    const s3 = flowReducer(s2, { type: 'ANSWER', question: 'chestOrDizzy', value: 'no' })
    expect(s3.question).toBe('severity')
    const s4 = flowReducer(s3, { type: 'ANSWER', question: 'severity', value: 'moderate' })
    expect(s4.step).toBe('result')
    expect(s4.result?.tier).toBe('urgent') // fever in a child
  })

  it('stops asking and shows emergency as soon as an answer is an emergency sign', () => {
    const s = run([...confirmed, { type: 'ANSWER', question: 'breathing', value: 'yes' }])
    expect(s.step).toBe('result')
    expect(s.result?.tier).toBe('emergency')
    expect(s.emergencyFromTranscript).toBe(false)
  })

  it('"don\'t know" on chest pain is treated as emergency (cautious)', () => {
    const s = run([
      ...confirmed,
      { type: 'ANSWER', question: 'breathing', value: 'no' },
      { type: 'ANSWER', question: 'chestOrDizzy', value: 'unknown' },
    ])
    expect(s.result?.tier).toBe('emergency')
  })
})

describe('flow: failures, demo, restart', () => {
  it('counts recognition failures and resets them on a successful transcript', () => {
    const s1 = run([...toDescribe, { type: 'FAILURE', notice: 'noise' }, { type: 'FAILURE', notice: 'noise' }])
    expect(s1.failures).toBe(2)
    expect(s1.notice).toBe('noise')
    const s2 = flowReducer(s1, { type: 'TRANSCRIPT', text: 'దగ్గు' })
    expect(s2.failures).toBe(0)
    expect(s2.notice).toBeNull()
  })

  it('loads a demo scenario straight into confirm', () => {
    const s = flowReducer(initialFlowState, { type: 'LOAD_DEMO', scenario: 'negation' })
    expect(s.step).toBe('confirm')
    expect(s.symptoms).toEqual(['fever'])
    expect(s.negated).toEqual(['chest_pain'])
    expect(s.demo).toBe('negation')
  })

  it('restart returns to welcome but keeps the consent decision', () => {
    const s = run([{ type: 'CONSENT', granted: true }, { type: 'PATIENT', patient: 'self' }, { type: 'RESTART' }])
    expect(s.step).toBe('welcome')
    expect(s.consent).toBe(true)
    expect(s.patient).toBeNull()
  })

  it('revoking consent (after "Delete my data") stops future saving but keeps the screen', () => {
    const s = run([{ type: 'CONSENT', granted: true }, { type: 'REVOKE_CONSENT' }])
    expect(s.consent).toBe(false)
    expect(s.step).toBe('who')
  })

  it('"misheard" on an emergency result goes back to describe', () => {
    const s = run([...toDescribe, { type: 'TRANSCRIPT', text: 'ఛాతీ నొప్పి' }, { type: 'BACK_TO_DESCRIBE' }])
    expect(s.step).toBe('describe')
    expect(s.result).toBeNull()
  })
})

describe('flow: demo scenarios reach the intended tiers', () => {
  it('emergency demo → emergency', () => {
    const s = flowReducer(initialFlowState, { type: 'LOAD_DEMO', scenario: 'emergency' })
    expect(s.result?.tier).toBe('emergency')
  })

  it('urgent demo → urgent after answering no to red flags', () => {
    const s = run([
      { type: 'LOAD_DEMO', scenario: 'urgent' },
      { type: 'CONFIRM', ok: true },
      { type: 'ANSWER', question: 'breathing', value: 'no' },
      { type: 'ANSWER', question: 'chestOrDizzy', value: 'no' },
      { type: 'ANSWER', question: 'severity', value: 'moderate' },
    ])
    expect(s.result?.tier).toBe('urgent')
  })

  it('non-urgent demo → non-urgent after answering no to red flags', () => {
    const s = run([
      { type: 'LOAD_DEMO', scenario: 'nonurgent' },
      { type: 'CONFIRM', ok: true },
      { type: 'ANSWER', question: 'breathing', value: 'no' },
      { type: 'ANSWER', question: 'chestOrDizzy', value: 'no' },
    ])
    expect(s.step).toBe('result')
    expect(s.result?.tier).toBe('nonurgent')
  })
})
