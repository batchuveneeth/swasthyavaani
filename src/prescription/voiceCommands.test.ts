import { describe, expect, it } from 'vitest'
import { interpretCaptureCommand, interpretReviewAnswer } from './voiceCommands'
import { interpretReminderAnswer } from './schedulerClient'

describe('spoken prescription answers', () => {
  it.each([
    ['సరే అండి', 'yes'], ['అవును సరిగ్గా ఉంది', 'yes'], ['సరిగ్గా', 'yes'], ['confirm', 'yes'],
    ['కాదు', 'no'], ['తప్పు ఉంది', 'no'], ['సరిగ్గా లేదు', 'no'], ['not correct', 'no'], ['రాత్రి వద్దు', 'no'],
    ['చదవలేను', 'unreadable'], ['తెలియదు', 'unreadable'], ['మళ్లీ చెప్పండి', 'replay'],
  ])('%s → %s', (said, kind) => expect(interpretReviewAnswer(said)?.kind).toBe(kind))

  it('turns spoken times into a schedule, and nothing else', () => {
    expect(interpretReviewAnswer('ఉదయం రాత్రి')).toEqual({ kind: 'timing', frequency: '1-0-1' })
    expect(interpretReviewAnswer('మధ్యాహ్నం మాత్రమే')).toEqual({ kind: 'timing', frequency: '0-1-0' })
    expect(interpretReviewAnswer('xyz')).toBeNull()
  })

  it('camera commands', () => {
    expect(interpretCaptureCommand('ఫోటో తీయండి')).toBe('photo')
    expect(interpretCaptureCommand('మళ్లీ తీయండి')).toBe('again')
    for (const said of ['అప్‌లోడ్', 'అప్లోడ్ చేయండి', 'ఫోటో అప్‌లోడ్', 'ఫోన్‌లోని ఫోటో ఎంచుకోండి', 'గ్యాలరీ', 'upload photo', 'choose a photo']) {
      expect(interpretCaptureCommand(said)).toBe('upload')
    }
    expect(interpretCaptureCommand('xyz')).toBeNull()
  })

  it.each([
    ['వేసుకున్నాను', 'taken'], ['అవును', 'taken'], ['yes taken', 'taken'],
    ['not taken', 'skip'], ['వేసుకోలేదు', 'skip'], ['ఇంకా వేసుకోలేదు', 'snooze'], ['not yet', 'snooze'], ['తర్వాత', 'snooze'],
    ['వద్దు', 'skip'], ['I know', null],
  ])('dose answer %s → %s', (said, action) => expect(interpretReminderAnswer(said)).toBe(action))
})
