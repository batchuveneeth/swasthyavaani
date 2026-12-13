import { interpretYesNo, isReplayCommand } from '../domain/answers'

export type ReviewAnswer = { kind: 'yes' | 'no' | 'unreadable' | 'replay' } | { kind: 'timing'; frequency: string }

/** What the user said about one medicine: right, wrong, cannot read, or when it should be taken. */
export function interpretReviewAnswer(raw: string): ReviewAnswer | null {
  const s = raw.trim().toLowerCase()
  if (/(చదవలే|తెలియ|తెలీ|unreadable|can.?t read|don.?t know)/.test(s)) return { kind: 'unreadable' }
  const wrong = /(తప్పు|wrong|incorrect|not (right|correct))/.test(s)
  const yn = wrong ? 'no' : interpretYesNo(s)
  if (yn === 'yes') return { kind: 'yes' }
  const slots = [/(ఉదయం|పొద్దున|morning)/, /(మధ్యాహ్నం|afternoon|\bnoon)/, /(రాత్రి|night)/].map((r) => (r.test(s) ? 1 : 0))
  // A negated time ("రాత్రి వద్దు") is ambiguous: never turn it into a schedule
  if (slots.includes(1)) return yn === 'no' ? { kind: 'no' } : { kind: 'timing', frequency: slots.join('-') }
  if (yn === 'no') return { kind: 'no' }
  if (/(సరిగ్గా|కరెక్ట్|\bcorrect|\bconfirm|\bright\b)/.test(s)) return { kind: 'yes' }
  if (isReplayCommand(s)) return { kind: 'replay' }
  return null
}

export type CaptureCommand = 'photo' | 'upload' | 'again' | 'close'

export function interpretCaptureCommand(raw: string): CaptureCommand | null {
  const s = raw.trim().toLowerCase().replace(/\u200c/g, '')
  if (/(ఆపు|ఆపండి|వద్దు|మూసి|close|stop|cancel)/.test(s)) return 'close'
  if (/(మళ్లీ|మళ్ళీ|again|retake)/.test(s)) return 'again'
  // Before 'photo': "choose a photo" must open the gallery, not the camera
  if (/(అప్లోడ్|ఎంచుకో|ఎంపిక|గ్యాలరీ|గ్యాలరి|ఫైల్|ఫోన్లో|ఉన్న ఫ|రెండో|రెండవ|upload|gallery|choose|select|\bfile|browse|second)/.test(s)) return 'upload'
  if (/(ఫోటో|ఫొటో|కెమెరా|తీయ|తియ్|తీయి|photo|camera|picture|take)/.test(s)) return 'photo'
  return null
}
