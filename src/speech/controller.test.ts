import { afterEach, describe, expect, it, vi } from 'vitest'
import { VoiceController } from './controller'
import { FakeSpeechAdapter } from './fake'

afterEach(() => vi.useRealTimers())

describe('VoiceController: turn-taking', () => {
  it('never has recognition running while speaking', async () => {
    const fake = new FakeSpeechAdapter({ supported: true, voice: true, results: [{ final: 'అవును' }] })
    const c = new VoiceController(fake)
    const listening = c.listen('te-IN', () => {})
    await c.say(['ఒకటి', 'రెండు'], 'te-IN')
    // The pending listen was cancelled and recognition stopped before the first sentence
    await expect(listening).resolves.toEqual({ kind: 'cancelled' })
    const firstSpeak = fake.log.indexOf('speak:ఒకటి')
    const lastSpeak = fake.log.indexOf('speak:రెండు')
    expect(fake.log.slice(0, firstSpeak)).toContain('stop')
    expect(fake.log.slice(firstSpeak, lastSpeak + 1).some((e) => e.startsWith('start'))).toBe(false)
    expect(c.speaking).toBe(false)
  })

  it('cancels speech before it starts listening', async () => {
    const fake = new FakeSpeechAdapter({ supported: true, voice: true, results: [{ final: 'సరే' }] })
    const c = new VoiceController(fake)
    void c.say(['చాలా పొడవైన వాక్యం'], 'te-IN')
    const outcome = await c.listen('te-IN', () => {})
    expect(outcome).toEqual({ kind: 'final', text: 'సరే', confidence: null })
    const speakAt = fake.log.indexOf('speak:చాలా పొడవైన వాక్యం')
    const cancelAfterSpeak = fake.log.indexOf('cancel', speakAt)
    expect(cancelAfterSpeak).toBeGreaterThan(speakAt)
    expect(cancelAfterSpeak).toBeLessThan(fake.log.indexOf('start:te-IN'))
  })
})

describe('VoiceController: outcomes', () => {
  it('passes interim text and returns the final transcript with confidence', async () => {
    const fake = new FakeSpeechAdapter({ supported: true, results: [{ final: 'జ్వరం', confidence: 0.9 }] })
    const interim: string[] = []
    const outcome = await new VoiceController(fake).listen('te-IN', (t) => interim.push(t))
    expect(interim).toEqual(['జ్వరం'])
    expect(outcome).toEqual({ kind: 'final', text: 'జ్వరం', confidence: 0.9 })
  })

  it.each([
    [{ final: '   ' }, { kind: 'error', notice: 'noise' }],
    [{ silence: true as const }, { kind: 'silence' }],
    [{ error: 'not-allowed' }, { kind: 'error', notice: 'permissionDenied' }],
    [{ error: 'network' }, { kind: 'error', notice: 'network' }],
    [{ error: 'audio-capture' }, { kind: 'error', notice: 'permissionDenied' }],
    [{ error: 'something-else' }, { kind: 'error', notice: 'noise' }],
  ])('maps %o to %o', async (result, expected) => {
    const fake = new FakeSpeechAdapter({ supported: true, results: [result] })
    await expect(new VoiceController(fake).listen('te-IN', () => {})).resolves.toEqual(expected)
  })

  it('reports unsupported when the browser has no speech recognition', async () => {
    const fake = new FakeSpeechAdapter({ supported: false })
    await expect(new VoiceController(fake).listen('te-IN', () => {})).resolves.toEqual({
      kind: 'error',
      notice: 'unsupported',
    })
  })

  it('treats 6 seconds without speech as silence and stops recognition', async () => {
    vi.useFakeTimers()
    const fake = new FakeSpeechAdapter({ supported: true, results: [] })
    const pending = new VoiceController(fake, 6000).listen('te-IN', () => {})
    await vi.advanceTimersByTimeAsync(6000)
    await expect(pending).resolves.toEqual({ kind: 'silence' })
    expect(fake.log).toContain('stop')
  })

  it('stopListening resolves the pending listen as cancelled', async () => {
    const fake = new FakeSpeechAdapter({ supported: true, results: [] })
    const c = new VoiceController(fake)
    const pending = c.listen('te-IN', () => {})
    c.stopListening()
    await expect(pending).resolves.toEqual({ kind: 'cancelled' })
    expect(c.listening).toBe(false)
  })
})
