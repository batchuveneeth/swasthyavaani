import { describe, expect, it } from 'vitest'
import { flowReducer, initialFlowState } from '../domain/flow'
import { intentToFlowEvent, resolveTextOrVoiceIntent, type UserIntent } from './intents'

function applyIntent(state: typeof initialFlowState, intent: UserIntent) {
  const event = intentToFlowEvent(intent)
  return event ? flowReducer(state, event) : state
}

describe('unified input layer: voice, text, and tap parity', () => {
  it('resolves voice and text identically across every triage step', () => {
    expect(resolveTextOrVoiceIntent('welcome', null, 'అవును')).toEqual({ type: 'CONSENT', granted: true })
    expect(resolveTextOrVoiceIntent('welcome', null, 'no')).toEqual({ type: 'CONSENT', granted: false })
    expect(resolveTextOrVoiceIntent('who', null, 'పిల్లలకు')).toEqual({ type: 'SELECT_PATIENT', patient: 'child' })
    expect(resolveTextOrVoiceIntent('describe', null, 'రెండు రోజులుగా జ్వరం')).toEqual({
      type: 'DESCRIBE_SYMPTOMS',
      text: 'రెండు రోజులుగా జ్వరం',
    })
    expect(resolveTextOrVoiceIntent('confirm', null, 'yes')).toEqual({ type: 'CONFIRM', ok: true })
    expect(resolveTextOrVoiceIntent('clarify', null, 'కడుపులో')).toEqual({
      type: 'CLARIFY_PAIN',
      symptom: 'stomach_pain',
    })
    expect(resolveTextOrVoiceIntent('followup', 'breathing', 'ఊపిరి ఆడటం లేదు')).toEqual({
      type: 'ANSWER_FOLLOWUP',
      event: { type: 'ANSWER', question: 'breathing', value: 'yes' },
    })
    expect(resolveTextOrVoiceIntent('followup', 'duration', '3 రోజులకు పైగా')).toEqual({
      type: 'ANSWER_FOLLOWUP',
      event: { type: 'ANSWER', question: 'duration', value: 'over3' },
    })
    expect(resolveTextOrVoiceIntent('followup', 'severity', 'తక్కువ')).toEqual({
      type: 'ANSWER_FOLLOWUP',
      event: { type: 'ANSWER', question: 'severity', value: 'mild' },
    })
    expect(resolveTextOrVoiceIntent('result', null, 'మళ్లీ చెప్పు')).toEqual({ type: 'REPLAY_GUIDANCE' })
  })

  it('produces identical final triage state via voice/text intents and tap intents, including mid-task switching', () => {
    const viaTap = (
      [
        { type: 'CONSENT', granted: false },
        { type: 'SELECT_PATIENT', patient: 'child' },
        { type: 'DESCRIBE_SYMPTOMS', text: 'రెండు రోజులుగా జ్వరం' },
        { type: 'CONFIRM', ok: true },
        { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question: 'breathing', value: 'no' } },
        { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question: 'chestOrDizzy', value: 'no' } },
        { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question: 'severity', value: 'moderate' } },
      ] satisfies UserIntent[]
    ).reduce(applyIntent, initialFlowState)

    // Voice -> Text -> Tap mixed mid-task
    const mixedInputs = [
      resolveTextOrVoiceIntent('welcome', null, 'వద్దు')!, // voice
      resolveTextOrVoiceIntent('who', null, 'a child')!, // text
      resolveTextOrVoiceIntent('describe', null, 'రెండు రోజులుగా జ్వరం')!, // text
      { type: 'CONFIRM', ok: true } as UserIntent, // tap
      resolveTextOrVoiceIntent('followup', 'breathing', 'లేదు')!, // voice
      { type: 'ANSWER_FOLLOWUP', event: { type: 'ANSWER', question: 'chestOrDizzy', value: 'no' } } as UserIntent, // tap
      resolveTextOrVoiceIntent('followup', 'severity', 'మధ్యస్థం')!, // text
    ]
    const viaMixed = mixedInputs.reduce(applyIntent, initialFlowState)

    expect(viaMixed.step).toBe('result')
    expect(viaMixed.result).toEqual(viaTap.result)
    expect(viaMixed.patient).toBe('child')
    expect(viaMixed.symptoms).toEqual(['fever'])
  })
})
