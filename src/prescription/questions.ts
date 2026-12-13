import { parseTranscript } from '../domain/parser'
import { isEmergencySymptom } from '../domain/symptoms'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { medicineReadAloudSentence } from './readAloud'
import type { ConfirmedMedicine, ConfirmedPrescription } from './types'

export type RxAnswer = { kind: 'answer' | 'ask_doctor' | 'emergency'; text: string }

const OVERDOSE = /(ఎక్కువ (మాత్రలు |మందులు |మందు )?(వేసు|మింగ)|చాలా (మాత్రలు|మందులు) (వేసు|మింగ)|overdose|too many|too much)/
const FOR_DOCTOR =
  /(ఆపే|ఆపొ|ఆపవ|ఆపాలా|మానే|మానొ|మర్చి|మరిచి|మిస్|మార్చ|పెంచ|తగ్గించ|రెట్టింపు|గర్భ|పాలిచ్చ|మద్యం|మందు తాగ|అలర్జీ|ఎలర్జీ|\bstop|\bskip|\bmiss|forg[oe]t|\bdouble|\bincrease|\breduce|\bchange|pregnan|breast|alcohol|allerg)/
const OTHER_TOPIC =
  /(ఎందుకు|దేనికి|దేనికోసం|ఉపయోగ|సైడ్|దుష్ప్రభావ|కూడదు|తగ్గుతు|నిద్ర వ|పాలు|నీళ్ల|కాఫీ|\bwhy\b|what.*\b(for|do|does)\b|side effect|avoid|better|cure|sleepy|milk|water|coffee|drive)/
const FOOD = /(భోజన|అన్నం|తిన|తిండి|పరగడుపు|\bfood|\bmeal|\beat|stomach)/
const SCHEDULE =
  /(ఎప్పుడు|ఎన్ని ?సార్లు|ఎన్ని|ఎన్నాళ్|ఎలా వేసు|సమయ|టైమ్|టైం|ఉదయం|మధ్యాహ్నం|రాత్రి|ఏ మందు|ఏ మాత్ర|మోతాదు|డోస్|\bwhen\b|how (many|often|much|long)|how (do|should) i take|what time|morning|afternoon|night|which medicine|\bdose|\bdosage|\bdays\b)/

function askedAbout(question: string, medicines: ConfirmedMedicine[]): ConfirmedMedicine[] {
  const named = medicines.filter((m) => {
    const first = m.name.toLowerCase().split(/[\s-]/)[0] ?? ''
    return first.length >= 4 && question.includes(first)
  })
  return named.length > 0 ? named : medicines
}

/**
 * Instant answers from the medicines the user has checked; works offline and sends nothing anywhere.
 * Returns null when the prescription itself does not hold the answer.
 */
export function answerFromPrescription(raw: string, rx: ConfirmedPrescription, lang: Lang): RxAnswer | null {
  const q = raw.trim().toLowerCase()
  if (OVERDOSE.test(q) || parseTranscript(raw).symptoms.some(isEmergencySymptom)) {
    return { kind: 'emergency', text: t(lang, 'rxAskEmergency') }
  }
  if (FOR_DOCTOR.test(q)) return { kind: 'ask_doctor', text: t(lang, 'rxAskDoctor') }
  if (OTHER_TOPIC.test(q)) return null
  const food = FOOD.test(q)
  if (!food && !SCHEDULE.test(q)) return null
  const lines = askedAbout(q, rx.medicines).map((m) => {
    const line = medicineReadAloudSentence(m, lang)
    const foodWritten = ['before_food', 'after_food', 'with_food'].includes(m.food_timing)
    return food && !foodWritten ? `${line} ${t(lang, 'rxAskNoFood')}` : line
  })
  return { kind: 'answer', text: lines.join(' ') }
}
