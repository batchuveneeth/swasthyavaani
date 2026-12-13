import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MIC_TO_SPEECH_MS, SPEECH_TO_MIC_MS, VoiceController } from './controller'
import { FakeSpeechAdapter } from './fake'

const LANG = 'te-IN' as const
const make = () => {
  const adapter = new FakeSpeechAdapter({ supported: true, voice: true })
  return { adapter, controller: new VoiceController(adapter) }
}

describe('one speaker, one mic', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('a new screen silences the old one, whose mic then reports nothing', async () => {
    const health = make()
    const rx = make()
    const heard = health.controller.listen(LANG, () => {})
    const said = rx.controller.say(['మందులు'], LANG)
    await expect(heard).resolves.toEqual({ kind: 'cancelled' })
    expect(health.controller.listening).toBe(false)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(said).resolves.toEqual({ finished: true, blocked: false })
  })

  it('a screen that goes away stops speaking and listening', async () => {
    const { controller } = make()
    const heard = controller.listen(LANG, () => {})
    controller.release()
    await expect(heard).resolves.toEqual({ kind: 'cancelled' })
    const said = controller.say(['ఒకటి', 'రెండు'], LANG)
    controller.release()
    await vi.advanceTimersByTimeAsync(1000)
    expect((await said).finished).toBe(false)
  })

  it('leaves a gap between the mic and the voice so no word is clipped', async () => {
    const { adapter, controller } = make()
    void controller.listen(LANG, () => {})
    const said = controller.say(['నమస్తే'], LANG)
    await vi.advanceTimersByTimeAsync(MIC_TO_SPEECH_MS - 10)
    expect(adapter.log).not.toContain('speak:నమస్తే')
    await vi.advanceTimersByTimeAsync(20)
    expect(adapter.log).toContain('speak:నమస్తే')
    await said

    const starts = () => adapter.log.filter((l) => l.startsWith('start')).length
    const before = starts()
    void controller.listen(LANG, () => {})
    expect(starts()).toBe(before)
    await vi.advanceTimersByTimeAsync(SPEECH_TO_MIC_MS + 10)
    expect(starts()).toBe(before + 1)
  })
})
