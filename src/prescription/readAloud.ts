import type { Lang } from '../domain/types'
import type { ConfirmedMedicine, ConfirmedPrescription } from './types'
import { summarySentence, purposeSentence } from './uses'

const UNREADABLE = 'UNREADABLE'

function formLabel(form: string, lang: Lang): string {
  const map: Record<string, { te: string; en: string }> = {
    Tab: { te: 'మాత్ర', en: 'tablet' },
    Cap: { te: 'క్యాప్సూల్', en: 'capsule' },
    Syp: { te: 'సిరప్', en: 'syrup' },
    Inj: { te: 'ఇంజెక్షన్', en: 'injection' },
    Oint: { te: 'ఆయింట్‌మెంట్', en: 'ointment' },
    Drops: { te: 'డ్రాప్స్', en: 'drops' },
    Inhaler: { te: 'ఇన్హేలర్', en: 'inhaler' },
    Powder: { te: 'పౌడర్', en: 'powder' },
  }
  return map[form]?.[lang] ?? (form === UNREADABLE ? '' : form)
}

function foodLabel(food: string, lang: Lang): string {
  const map: Record<string, { te: string; en: string }> = {
    before_food: { te: 'భోజనానికి ముందు', en: 'before food' },
    after_food: { te: 'భోజనం తర్వాత', en: 'after food' },
    with_food: { te: 'భోజనంతో పాటు', en: 'with food' },
    any: { te: '', en: '' },
  }
  return map[food]?.[lang] ?? ''
}

/** "1 Tab" → "1 మాత్ర"; anything else is read as written. */
function dosePhraseTe(dose: string): string {
  const m = /^([\d./½]+)\s*(tab|cap)[a-z]*\.?$/i.exec(dose.trim())
  if (!m) return dose
  const n = m[1] === '1/2' || m[1] === '½' ? 'అర' : m[1]!
  const many = Number(n) > 1
  return m[2]!.toLowerCase() === 'tab' ? `${n} ${many ? 'మాత్రలు' : 'మాత్ర'}` : `${n} ${many ? 'క్యాప్సూల్స్' : 'క్యాప్సూల్'}`
}

/** "20:30" → "రాత్రి 8:30" / "8:30 at night" */
export function timePhrase(hhmm: string, lang: Lang): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number)
  const clock = `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}`
  const i = h < 12 ? 0 : h < 16 ? 1 : h < 19 ? 2 : 3
  return lang === 'te'
    ? `${['ఉదయం', 'మధ్యాహ్నం', 'సాయంత్రం', 'రాత్రి'][i]} ${clock} గంటలకు`
    : `${clock} ${['in the morning', 'in the afternoon', 'in the evening', 'at night'][i]}`
}

function frequencyPhrase(med: ConfirmedMedicine, lang: Lang): string {
  const s = med.parsed_schedule
  if (med.frequency === UNREADABLE || s.kind === 'unparsed') {
    return lang === 'te' ? 'సమయం చదవలేకపోయాము' : 'schedule unreadable'
  }
  if (s.is_sos) {
    return lang === 'te' ? 'అవసరమైనప్పుడు మాత్రమే' : 'only when needed'
  }
  if (s.alternate_days) {
    return lang === 'te' ? 'రోజు విడిచి రోజు' : 'every alternate day'
  }
  if (s.weekly) {
    return lang === 'te' ? 'వారానికి ఒకసారి' : 'once a week'
  }
  if (s.kind === 'tapering') {
    return lang === 'te' ? `తగ్గిస్తూ వేసుకునే క్రమం (${med.frequency})` : `tapering schedule (${med.frequency})`
  }
  if (s.interval_hours) {
    return lang === 'te' ? `ప్రతి ${s.interval_hours} గంటలకు` : `every ${s.interval_hours} hours`
  }

  const slots: string[] = []
  if (s.morning > 0) slots.push(lang === 'te' ? 'ఉదయం' : 'morning')
  if (s.afternoon > 0) slots.push(lang === 'te' ? 'మధ్యాహ్నం' : 'afternoon')
  if (s.night > 0) slots.push(lang === 'te' ? 'రాత్రి' : 'night')
  if (s.bedtime > 0) slots.push(lang === 'te' ? 'నిద్రపోయే ముందు' : 'bedtime')

  if (slots.length === 0) return med.frequency
  if (lang === 'te') return slots.join(', ')
  if (slots.length === 1) return `in the ${slots[0]}`
  if (slots.length === 2) return `in the ${slots[0]} and ${slots[1]}`
  return `in the ${slots.slice(0, -1).join(', ')} and ${slots[slots.length - 1]}`
}

function durationPhrase(days: number | string, lang: Lang): string {
  if (days === UNREADABLE) return lang === 'te' ? 'రోజులు చదవలేకపోయాము' : 'for an unreadable duration'
  if (days === 'till_finished') return lang === 'te' ? 'మందు అయిపోయే వరకు' : 'until finished'
  if (days === 'ongoing') return lang === 'te' ? 'నిరంతరం కొనసాగించండి' : 'as ongoing treatment'
  return lang === 'te' ? `${days} రోజులు` : `for ${days} days`
}

/**
 * Reviewed template-based sentence for a single confirmed medicine.
 * Never invents doses or recommendations; marks unreadable fields plainly.
 */
export function medicineReadAloudSentence(med: ConfirmedMedicine, lang: Lang): string {
  if (med.name === UNREADABLE) {
    return lang === 'te'
      ? 'ఈ మందు పేరు చదవలేకపోయాము. దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.'
      : 'This medicine name could not be read. Please ask your doctor or pharmacist.'
  }

  const strengthPart = med.strength !== UNREADABLE ? ` ${med.strength}` : ''
  const formWord = formLabel(med.form, lang)
  // An unreadable dose is left out, never guessed.
  const doseText = med.dose !== UNREADABLE ? med.dose : formWord
  const freqText = frequencyPhrase(med, lang)
  const foodText = foodLabel(med.food_timing, lang)
  const durText = durationPhrase(med.duration_days, lang)

  if (lang === 'te') {
    const parts = [`${med.name}${strengthPart}`, dosePhraseTe(doseText), freqText, foodText, durText].filter(Boolean)
    return `${parts.join(', ')} వేసుకోండి.`
  }

  const dosePhrase = doseText ? `Take ${doseText} of ${med.name}${strengthPart}` : `Take ${med.name}${strengthPart}`
  const tail = [freqText, foodText, durText].filter(Boolean).join(' ')
  return `${dosePhrase} ${tail}.`.replace(/\s+/g, ' ').trim()
}

/** Reviewed template-based read-aloud lines for an entire confirmed prescription. */
export function prescriptionReadAloudLines(rx: ConfirmedPrescription, lang: Lang): string[] {
  const lines: string[] = []
  const dr = rx.doctor !== UNREADABLE ? rx.doctor : lang === 'te' ? 'పేరు చదవలేని డాక్టర్' : 'an unreadable doctor name'
  if (lang === 'te') {
    lines.push(`${dr} గారి ప్రిస్క్రిప్షన్. ఇందులో ${rx.medicines.length} మందులు ఉన్నాయి.`)
  } else {
    lines.push(`Prescription from ${dr}. There are ${rx.medicines.length} medicines listed.`)
  }

  for (const med of rx.medicines) {
    lines.push(medicineReadAloudSentence(med, lang))
    if (med.name !== UNREADABLE) lines.push(purposeSentence(med.name, lang))
  }
  lines.push(summarySentence(rx, lang))

  lines.push(
    lang === 'te'
      ? 'ఇది రోగ నిర్ధారణ కాదు. సందేహం ఉంటే మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.'
      : 'This is not a diagnosis. Please ask your doctor or pharmacist if you have questions.',
  )
  return lines
}
