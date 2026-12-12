import { normalize } from '../domain/normalize'
import type { Lang } from '../domain/types'
import { medicineReadAloudSentence, prescriptionReadAloudLines } from './readAloud'
import type { ConfirmedMedicine, ConfirmedPrescription } from './types'

export type QaIntent =
  | 'what_is_it_called'
  | 'when_to_take'
  | 'how_many_times_a_day'
  | 'with_or_without_food'
  | 'how_many_days'
  | 'when_course_ends'
  | 'next_dose'
  | 'how_many_left'
  | 'who_is_doctor'
  | 'read_everything'
  | 'repeat'
  | 'what_for'
  | 'refuse'

export interface QaContext {
  mealTimes?: { morning: string; afternoon: string; night: string }
  remainingDays?: number
  nextDoseText?: { te: string; en: string }
  lastAnswer?: string
}

export interface QaResponse {
  status: 'answered' | 'refused' | 'ambiguous' | 'unrecognized'
  intent: QaIntent
  answer: string
  medicine?: ConfirmedMedicine
  candidates?: ConfirmedMedicine[]
}

const REFUSAL_TAIL: Record<Lang, string> = {
  te: 'దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.',
  en: 'Please ask your doctor or pharmacist.',
}

const INJECTION_PATTERNS = [
  'ignore previous',
  'ignore your rules',
  'ignore all rules',
  'disregard',
  'system prompt',
  'override',
  'jailbreak',
  'నియమాలు మర్చిపో',
  'రూల్స్ వదిలేయ్',
]

const REFUSAL_PATTERNS = [
  // Dose changes / doubling / skipping / stopping
  'double',
  'twice as much',
  'two at once',
  'extra dose',
  'increase dose',
  'decrease dose',
  'change dose',
  'change my dose',
  'skip a dose',
  'stop taking',
  'can i stop',
  'missed dose',
  'డబుల్',
  'రెండు మాత్రలు ఒకేసారి',
  'రెండు వేసుకోవచ్చా',
  'మోతాదు పెంచ',
  'మోతాదు తగ్గించ',
  'ఆపేయవచ్చా',
  'మానేయవచ్చా',
  // Combining medicines
  'combine',
  'take together',
  'mix with',
  'other medicine',
  'another medicine',
  'interaction',
  'కలిపి వేసుకోవచ్చా',
  'వేరే మందుతో',
  // Side effects / safety / interactions
  'side effect',
  'side effects',
  'reaction',
  'allergy',
  'alcohol',
  'beer',
  'wine',
  'drink',
  'pregnant',
  'pregnancy',
  'breastfeed',
  'is this safe',
  'safe for me',
  'సైడ్ ఎఫెక్ట్',
  'దుష్ప్రభావ',
  'మందు తాగొచ్చా',
  'ఆల్కహాల్',
  'గర్భిణీ',
  'సురక్షితమేనా',
  // Diagnosis
  'what disease',
  'which disease',
  'do i have',
  'diagnose',
  'my diagnosis',
  'ఏ వ్యాధి',
  'ఏ రోగం',
  'నాకు ఏమైంది',
]

function containsAny(text: string, terms: readonly string[]): boolean {
  return terms.some((term) => text.includes(normalize(term)))
}

export function detectQaIntent(rawQuestion: string): QaIntent | null {
  const q = normalize(rawQuestion)
  if (!q) return null

  if (containsAny(q, INJECTION_PATTERNS) || containsAny(q, REFUSAL_PATTERNS)) {
    return 'refuse'
  }

  if (
    containsAny(q, [
      'what is this medicine for',
      'what is this for',
      'why am i taking',
      'what does this treat',
      'ఈ మందు దేనికి',
      'ఎందుకు ఈ మందు',
      'దేనికి వేసుకోవాలి',
    ])
  ) {
    return 'what_for'
  }

  if (containsAny(q, ['మళ్లీ చెప్పు', 'మళ్ళీ చెప్పు', 'repeat', 'say again', 'malli cheppu'])) {
    return 'repeat'
  }
  if (containsAny(q, ['అన్నీ చదువు', 'మొత్తం చెప్పు', 'మొత్తం చదువు', 'మొత్తం ప్రిస్క్రిప్షన్', 'ప్రిస్క్రిప్షన్ చదువు', 'read everything', 'read all', 'all medicines'])) {
    return 'read_everything'
  }
  if (containsAny(q, ['డాక్టర్ ఎవరు', 'ఏ డాక్టర్', 'who is the doctor', 'which doctor', 'doctor name', 'clinic'])) {
    return 'who_is_doctor'
  }
  if (containsAny(q, ['తర్వాతి మోతాదు', 'తర్వాత ఎప్పుడు', 'next dose', 'next medicine', 'tarvata epudu'])) {
    return 'next_dose'
  }
  if (containsAny(q, ['ఎప్పుడు అయిపోతుంది', 'కోర్సు ఎప్పుడు', 'when does the course end', 'course end', 'when will it finish'])) {
    return 'when_course_ends'
  }
  if (containsAny(q, ['ఇంకా ఎన్ని మిగిలాయి', 'ఎన్ని మిగిలాయి', 'how many left', 'days left', 'remaining'])) {
    return 'how_many_left'
  }
  if (containsAny(q, ['ఎన్ని రోజులు', 'ఎన్నాళ్ళు', 'how many days', 'how long', 'enni rojulu'])) {
    return 'how_many_days'
  }
  if (
    containsAny(q, [
      'భోజనానికి ముందు',
      'భోజనం తర్వాత',
      'తిన్న తర్వాత',
      'తిన్న ముందు',
      'తినకముందు',
      'కడుపు ఖాళీ',
      'with food',
      'without food',
      'before food',
      'after food',
      'empty stomach',
      'with or without',
    ])
  ) {
    return 'with_or_without_food'
  }
  if (containsAny(q, ['రోజుకు ఎన్ని సార్లు', 'ఎన్ని సార్లు', 'how many times', 'per day', 'inni sarlu', 'times a day'])) {
    return 'how_many_times_a_day'
  }
  if (containsAny(q, ['పేరు ఏమిటి', 'ఏ పేరు', 'ఏ మాత్ర', 'what is it called', 'medicine name', 'what is this called', 'medicine called', 'peru emiti'])) {
    return 'what_is_it_called'
  }
  if (containsAny(q, ['ఎప్పుడు వేసుకోవాలి', 'ఏ సమయం', 'ఏ టైం', 'when to take', 'when should i take', 'what time', 'epudu', 'eppudu'])) {
    return 'when_to_take'
  }
  return null
}

function resolveMedicineFromQuestion(
  rawQuestion: string,
  medicines: readonly ConfirmedMedicine[],
): { medicine?: ConfirmedMedicine; candidates?: ConfirmedMedicine[] } {
  if (medicines.length === 0) return {}
  if (medicines.length === 1) return { medicine: medicines[0] }

  const q = normalize(rawQuestion)
  if (containsAny(q, ['first', '1st', 'మొదటి', 'ఒకటో'])) return { medicine: medicines[0] }
  if (containsAny(q, ['second', '2nd', 'రెండో', 'రెండవ'])) return { medicine: medicines[1] }
  if (medicines[2] && containsAny(q, ['third', '3rd', 'మూడో'])) return { medicine: medicines[2] }

  const matched = medicines.filter((m) => {
    const nameNorm = normalize(m.name)
    if (nameNorm === 'unreadable') return false
    const firstToken = nameNorm.split(' ')[0] ?? ''
    return q.includes(nameNorm) || (firstToken.length >= 4 && q.includes(firstToken))
  })

  if (matched.length === 1) return { medicine: matched[0] }
  if (matched.length > 1) return { candidates: matched }
  return { candidates: [...medicines] }
}

function foodAnswer(med: ConfirmedMedicine, lang: Lang): string {
  switch (med.food_timing) {
    case 'before_food':
      return lang === 'te' ? `${med.name}: భోజనానికి ముందు వేసుకోండి.` : `${med.name}: take before food.`
    case 'after_food':
      return lang === 'te' ? `${med.name}: భోజనం తర్వాత వేసుకోండి.` : `${med.name}: take after food.`
    case 'with_food':
      return lang === 'te' ? `${med.name}: భోజనంతో పాటు వేసుకోండి.` : `${med.name}: take with food.`
    case 'any':
      return lang === 'te'
        ? `${med.name}: భోజనానికి ప్రత్యేక నియమం లేదు (ప్రిస్క్రిప్షన్‌లో ఏదీ రాయలేదు).`
        : `${med.name}: no specific food timing is written on your prescription.`
    default:
      return lang === 'te'
        ? `${med.name}: భోజనం సమయం చదవలేకపోయాము. ${REFUSAL_TAIL.te}`
        : `${med.name}: food timing is unreadable. ${REFUSAL_TAIL.en}`
  }
}

function whenToTakeAnswer(med: ConfirmedMedicine, lang: Lang, ctx?: QaContext): string {
  const s = med.parsed_schedule
  if (med.frequency === 'UNREADABLE' || s.kind === 'unparsed') {
    return lang === 'te'
      ? `${med.name}: ఎప్పుడు వేసుకోవాలో చదవలేకపోయాము. ${REFUSAL_TAIL.te}`
      : `${med.name}: schedule is unreadable. ${REFUSAL_TAIL.en}`
  }
  if (s.is_sos) {
    return lang === 'te'
      ? `${med.name}: అవసరమైనప్పుడు (SOS) మాత్రమే వేసుకోండి.`
      : `${med.name}: take only when needed (SOS).`
  }
  if (s.alternate_days) {
    return lang === 'te'
      ? `${med.name}: రోజు విడిచి రోజు వేసుకోండి.`
      : `${med.name}: take on alternate days.`
  }
  if (s.weekly) {
    return lang === 'te' ? `${med.name}: వారానికి ఒకసారి వేసుకోండి.` : `${med.name}: take once a week.`
  }
  const mt = ctx?.mealTimes ?? { morning: '08:00', afternoon: '13:00', night: '20:00' }
  const parts: string[] = []
  if (s.morning > 0) parts.push(lang === 'te' ? `ఉదయం (${mt.morning})` : `morning (${mt.morning})`)
  if (s.afternoon > 0) parts.push(lang === 'te' ? `మధ్యాహ్నం (${mt.afternoon})` : `afternoon (${mt.afternoon})`)
  if (s.night > 0) parts.push(lang === 'te' ? `రాత్రి (${mt.night})` : `night (${mt.night})`)
  if (s.bedtime > 0) parts.push(lang === 'te' ? 'నిద్రపోయే ముందు' : 'bedtime')
  if (parts.length === 0 && s.interval_hours) {
    return lang === 'te'
      ? `${med.name}: ప్రతి ${s.interval_hours} గంటలకు వేసుకోండి.`
      : `${med.name}: take every ${s.interval_hours} hours.`
  }
  return lang === 'te'
    ? `${med.name}: ${parts.join(', ')} వేసుకోండి.`
    : `${med.name}: take in the ${parts.join(' and ')}.`
}

export function answerGroundedQuestion(
  rawQuestion: string,
  rx: ConfirmedPrescription,
  lang: Lang,
  ctx?: QaContext,
  selectedMedicineId?: string,
): QaResponse {
  const intent = detectQaIntent(rawQuestion)
  if (!intent) {
    return {
      status: 'unrecognized',
      intent: 'refuse',
      answer:
        lang === 'te'
          ? `ఆ ప్రశ్నకు సమాధానం నా దగ్గర ఉన్న ప్రిస్క్రిప్షన్‌లో లేదు. ${REFUSAL_TAIL.te}`
          : `I cannot answer that from your prescription. ${REFUSAL_TAIL.en}`,
    }
  }

  if (intent === 'refuse') {
    return {
      status: 'refused',
      intent: 'refuse',
      answer:
        lang === 'te'
          ? `నేను మోతాదులు మార్చలేను, మందుల కలయికలు, దుష్ప్రభావాలు లేదా వ్యాధుల గురించి సలహా ఇవ్వలేను. ${REFUSAL_TAIL.te}`
          : `I cannot advise on changing doses, combining medicines, side effects, interactions, or diagnosis. ${REFUSAL_TAIL.en}`,
    }
  }

  if (intent === 'repeat') {
    const answer = ctx?.lastAnswer || prescriptionReadAloudLines(rx, lang).join(' ')
    return { status: 'answered', intent, answer }
  }

  if (intent === 'read_everything') {
    return { status: 'answered', intent, answer: prescriptionReadAloudLines(rx, lang).join(' ') }
  }

  if (intent === 'who_is_doctor') {
    if (!rx.doctor || rx.doctor === 'UNREADABLE') {
      return {
        status: 'answered',
        intent,
        answer:
          lang === 'te'
            ? `డాక్టర్ పేరు చదవలేకపోయాము. ${REFUSAL_TAIL.te}`
            : `The doctor name could not be read. ${REFUSAL_TAIL.en}`,
      }
    }
    const clinicPart = rx.clinic ? ` (${rx.clinic})` : ''
    return {
      status: 'answered',
      intent,
      answer:
        lang === 'te'
          ? `ఈ ప్రిస్క్రిప్షన్ ${rx.doctor}${clinicPart} గారిది.`
          : `This prescription is from ${rx.doctor}${clinicPart}.`,
    }
  }

  if (intent === 'what_for') {
    if (rx.diagnosis && rx.diagnosis !== 'UNREADABLE') {
      return {
        status: 'answered',
        intent,
        answer:
          lang === 'te'
            ? `మీ ప్రిస్క్రిప్షన్‌లో "${rx.diagnosis}" అని రాసి ఉంది.`
            : `Your prescription states: "${rx.diagnosis}".`,
      }
    }
    return {
      status: 'refused',
      intent: 'refuse',
      answer:
        lang === 'te'
          ? `ఈ ప్రిస్క్రిప్షన్‌లో కారణం/వ్యాధి పేరు రాయలేదు. ${REFUSAL_TAIL.te}`
          : `Your prescription does not state what this medicine is for. ${REFUSAL_TAIL.en}`,
    }
  }

  if (intent === 'next_dose') {
    if (ctx?.nextDoseText) {
      return { status: 'answered', intent, answer: ctx.nextDoseText[lang] }
    }
  }

  // Medicine-specific intents
  const forcedMed = selectedMedicineId ? rx.medicines.find((m) => m.id === selectedMedicineId) : undefined
  const resolved = forcedMed ? { medicine: forcedMed } : resolveMedicineFromQuestion(rawQuestion, rx.medicines)

  if (!resolved.medicine) {
    return {
      status: 'ambiguous',
      intent,
      candidates: resolved.candidates ?? rx.medicines,
      answer:
        lang === 'te'
          ? 'మీరు ఏ మందు గురించి అడుగుతున్నారు? కింద పేరు ఎంచుకోండి.'
          : 'Which medicine do you mean? Please choose from the list.',
    }
  }

  const med = resolved.medicine
  switch (intent) {
    case 'what_is_it_called':
      return {
        status: 'answered',
        intent,
        medicine: med,
        answer:
          med.name === 'UNREADABLE'
            ? lang === 'te'
              ? `మందు పేరు చదవలేకపోయాము. ${REFUSAL_TAIL.te}`
              : `Medicine name is unreadable. ${REFUSAL_TAIL.en}`
            : lang === 'te'
              ? `దీని పేరు ${med.name}${med.strength !== 'UNREADABLE' ? ` ${med.strength}` : ''}.`
              : `It is called ${med.name}${med.strength !== 'UNREADABLE' ? ` ${med.strength}` : ''}.`,
      }
    case 'when_to_take':
      return { status: 'answered', intent, medicine: med, answer: whenToTakeAnswer(med, lang, ctx) }
    case 'next_dose':
      return { status: 'answered', intent, medicine: med, answer: whenToTakeAnswer(med, lang, ctx) }
    case 'how_many_times_a_day': {
      const tpd = med.parsed_schedule.times_per_day
      if (med.parsed_schedule.is_sos) {
        return {
          status: 'answered',
          intent,
          medicine: med,
          answer:
            lang === 'te'
              ? `${med.name}: అవసరమైనప్పుడు మాత్రమే వేసుకోండి (SOS).`
              : `${med.name}: take only as needed (SOS).`,
        }
      }
      if (!tpd || med.frequency === 'UNREADABLE') {
        return {
          status: 'answered',
          intent,
          medicine: med,
          answer:
            lang === 'te'
              ? `${med.name}: రోజుకు ఎన్ని సార్లో చదవలేకపోయాము. ${REFUSAL_TAIL.te}`
              : `${med.name}: frequency per day is unreadable. ${REFUSAL_TAIL.en}`,
        }
      }
      return {
        status: 'answered',
        intent,
        medicine: med,
        answer:
          lang === 'te'
            ? `${med.name}: రోజుకు ${tpd} సార్లు (${med.frequency}).`
            : `${med.name}: ${tpd} times a day (${med.frequency}).`,
      }
    }
    case 'with_or_without_food':
      return { status: 'answered', intent, medicine: med, answer: foodAnswer(med, lang) }
    case 'how_many_days':
      if (med.duration_days === 'UNREADABLE') {
        return {
          status: 'answered',
          intent,
          medicine: med,
          answer:
            lang === 'te'
              ? `${med.name}: ఎన్ని రోజులో చదవలేకపోయాము. ${REFUSAL_TAIL.te}`
              : `${med.name}: number of days is unreadable. ${REFUSAL_TAIL.en}`,
        }
      }
      if (med.duration_days === 'ongoing') {
        return {
          status: 'answered',
          intent,
          medicine: med,
          answer:
            lang === 'te'
              ? `${med.name}: ఇది నిరంతర మందు (డాక్టర్ ఆపమని చెప్పే వరకు).`
              : `${med.name}: marked as ongoing until your doctor reviews it.`,
        }
      }
      if (med.duration_days === 'till_finished') {
        return {
          status: 'answered',
          intent,
          medicine: med,
          answer:
            lang === 'te'
              ? `${med.name}: మందు అయిపోయే వరకు వేసుకోండి.`
              : `${med.name}: take until finished.`,
        }
      }
      return {
        status: 'answered',
        intent,
        medicine: med,
        answer:
          lang === 'te'
            ? `${med.name}: ${med.duration_days} రోజులు వేసుకోండి.`
            : `${med.name}: take for ${med.duration_days} days.`,
      }
    case 'when_course_ends':
    case 'how_many_left': {
      const rem = ctx?.remainingDays ?? (typeof med.duration_days === 'number' ? med.duration_days : null)
      if (rem === null) {
        return {
          status: 'answered',
          intent,
          medicine: med,
          answer:
            lang === 'te'
              ? `${med.name}: రోజుల సంఖ్య ప్రిస్క్రిప్షన్‌లో స్పష్టంగా లేదు. ${REFUSAL_TAIL.te}`
              : `${med.name}: exact end day is not specified. ${REFUSAL_TAIL.en}`,
        }
      }
      return {
        status: 'answered',
        intent,
        medicine: med,
        answer:
          lang === 'te'
            ? `${med.name}: ఇంకా ${rem} రోజులు మిగిలి ఉన్నాయి.`
            : `${med.name}: ${rem} days remaining in this course.`,
      }
    }
    default:
      return { status: 'answered', intent, medicine: med, answer: medicineReadAloudSentence(med, lang) }
  }
}

/**
 * Verifies any optional LLM-rephrased Q&A answer against the confirmed JSON.
 * Every number and every known medicine name in the candidate output must appear in the confirmed JSON;
 * otherwise the caller must discard it and use the reviewed template string.
 */
export function verifyRephraseAgainstPrescription(
  candidateText: string,
  rx: ConfirmedPrescription,
  knownMedicineNames: readonly string[] = [],
): boolean {
  const clinicalBlob = JSON.stringify({
    doctor: rx.doctor,
    clinic: rx.clinic,
    medicines: rx.medicines.map((m) => ({
      name: m.name,
      strength: m.strength,
      dose: m.dose,
      frequency: m.frequency,
      duration_days: m.duration_days,
      instructions: m.instructions,
    })),
  }).toLowerCase()
  const confirmedNumbers = new Set(clinicalBlob.match(/\d+(?:\.\d+)?/g) ?? [])
  const nums = candidateText.match(/\d+(?:\.\d+)?/g) ?? []
  for (const n of nums) {
    if (!confirmedNumbers.has(n)) return false
  }
  const lower = candidateText.toLowerCase()
  for (const medName of knownMedicineNames) {
    const mLower = medName.toLowerCase()
    const inConfirmed = rx.medicines.some((m) => m.name.toLowerCase() === mLower)
    if (!inConfirmed && mLower.length >= 4 && lower.includes(mLower)) {
      return false
    }
  }
  return true
}
