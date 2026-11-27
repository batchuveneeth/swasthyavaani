import { containsTerm, isLatin, latinWordRegex, normalize } from './normalize'
import { extractDuration, extractSeverity, parseTranscript } from './parser'
import { isEmergencySymptom } from './symptoms'
import type { Duration, Patient, Severity, SymptomId, YesNo } from './types'

const UNKNOWN_TERMS = ['తెలియదు', 'తెలీదు', 'తెలియట్లేదు', 'తెలియడం లేదు', 'చెప్పలేను', "don't know", 'dont know', 'do not know', 'not sure', 'no idea', 'unknown', 'telidu', 'teliyadu', 'theliyadu']
// 'అవున' is a stem: matches అవును and the polite అవునండి (the final vowel changes)
const YES_TERMS = ['అవున', 'ఔను', 'సరే', 'హా', 'ఉంది', 'ఉన్నాయి', 'ఉన్నది', 'ఉంటుంది', 'yes', 'yeah', 'yep', 'ok', 'okay', 'sure', 'avunu', 'sare', 'undi', 'haa']
const NO_TERMS = ['కాదు', 'వద్దు', 'లేద', 'లేవు', 'no', 'nope', 'nah', 'not', 'ledu', 'levu', 'vaddu', 'kadu']

/**
 * Word match for short answers. Multi-word or Latin terms use phrase/word matching.
 * Single Telugu words match the start of a word (అవును → అవునండి), except very short
 * ones like "హా", which must be the whole word (so హాస్పిటల్ is not "yes").
 */
function hasWord(text: string, term: string): boolean {
  if (isLatin(term)) return latinWordRegex(term).test(text)
  if (term.includes(' ')) return text.includes(term)
  const tokens = text.replace(/,/g, ' ').split(' ').filter(Boolean)
  return tokens.some((t) => (term.length <= 2 ? t === term : t.startsWith(term)))
}

function isUnknown(text: string): boolean {
  return UNKNOWN_TERMS.some((t) => hasWord(text, t))
}

/** Spoken yes / no / don't know. Returns null when unclear or contradictory, so the app re-asks. */
export function interpretYesNo(raw: string): YesNo | null {
  const text = normalize(raw)
  if (!text) return null
  if (isUnknown(text)) return 'unknown'
  const yes = YES_TERMS.some((t) => hasWord(text, t))
  const no = NO_TERMS.some((t) => hasWord(text, t))
  if (yes && no) return null
  if (yes) return 'yes'
  if (no) return 'no'
  return null
}

/**
 * Answer to a red-flag question (breathing; chest/dizziness/fainting). A spoken emergency phrase
 * counts as YES even if it contains "లేదు": "ఊపిరి ఆడటం లేదు" means "I can't breathe", not "no".
 */
export function interpretRedFlagAnswer(raw: string): YesNo | null {
  if (parseTranscript(raw).symptoms.some(isEmergencySymptom)) return 'yes'
  return interpretYesNo(raw)
}

const PATIENT_TERMS: [Patient, string[]][] = [
  ['pregnant', ['గర్భిణ', 'గర్భవతి', 'గర్భంతో', 'కడుపుతో ఉంది', 'pregnant', 'pregnancy']],
  ['child', ['పిల్ల', 'పాప', 'బాబు', 'అబ్బాయి', 'అమ్మాయి', 'బిడ్డ', 'కొడుకు', 'కూతురు', 'మనవడు', 'మనవరాలు', 'child', 'kid', 'baby', 'son', 'daughter', 'boy', 'girl']],
  ['elderly', ['అమ్మ', 'నాన్న', 'తాత', 'బామ్మ', 'అవ్వ', 'నానమ్మ', 'అమ్మమ్మ', 'పెద్దవారి', 'పెద్దాయన', 'ముసలి', 'elderly', 'mother', 'father', 'grandfather', 'grandmother', 'grandma', 'grandpa', 'old', 'mom', 'dad']],
  ['self', ['నాకు', 'నేను', 'నాది', 'me', 'myself', 'self', 'mine', 'i']],
]

/** Who the patient is. Checked in order pregnant → child → elderly → self ("అమ్మాయి" is a child, not "అమ్మ"). */
export function interpretPatient(raw: string): Patient | null {
  const text = normalize(raw)
  if (!text) return null
  for (const [patient, terms] of PATIENT_TERMS) {
    if (terms.some((t) => containsTerm(text, t))) return patient
  }
  if (text.split(' ').includes('నా')) return 'self'
  return null
}

export function interpretDuration(raw: string): Duration | 'unknown' | null {
  const text = normalize(raw)
  if (!text) return null
  if (isUnknown(text)) return 'unknown'
  return extractDuration(text) ?? null
}

export function interpretSeverity(raw: string): Severity | 'unknown' | null {
  const text = normalize(raw)
  if (!text) return null
  if (isUnknown(text)) return 'unknown'
  return extractSeverity(text) ?? null
}

const PAIN_LOCATION_TERMS: [SymptomId, string[]][] = [
  ['chest_pain', ['ఛాతీ', 'ఛాతి', 'గుండె', 'chest', 'heart']],
  ['stomach_pain', ['కడుపు', 'పొట్ట', 'stomach', 'belly', 'abdomen']],
  ['headache', ['తల', 'head']],
  ['body_pain', ['ఒళ్ళ', 'ఒళ్ల', 'ఒంటి', 'కీళ్ల', 'body', 'joints']],
]

/** Where the pain is, when the user first said only "నొప్పి". Chest is checked first (most serious). */
export function interpretPainLocation(raw: string): SymptomId | null {
  const text = normalize(raw)
  if (!text) return null
  for (const [id, terms] of PAIN_LOCATION_TERMS) {
    if (terms.some((t) => containsTerm(text, t))) return id
  }
  return null
}

const REPLAY_TERMS =['మళ్లీ', 'మళ్ళీ', 'repeat', 'again', 'replay', 'malli', 'once more']

export function isReplayCommand(raw: string): boolean {
  const text = normalize(raw)
  return REPLAY_TERMS.some((t) => containsTerm(text, t))
}
