import type { Lang } from '../domain/types'
import type { ConfirmedPrescription } from './types'

/**
 * What common medicines are usually given for, in everyday words.
 * Exact names only: a near match could describe the wrong medicine. Medicines with several very
 * different or sensitive uses are left out on purpose; the app then says to ask the doctor.
 * DRAFT: must be checked by a doctor or pharmacist before real use.
 */
const USES: Array<{ te: string; en: string; names: string }> = [
  {
    te: 'జ్వరం, నొప్పి తగ్గడానికి',
    en: 'fever and pain',
    names: 'paracetamol|acetaminophen|dolo|crocin|crocin advance|calpol|pacimol|febrex|ibuprofen|brufen|combiflam|ibugesic plus|meftal-p|mefenamic acid',
  },
  {
    te: 'నొప్పి, వాపు తగ్గడానికి',
    en: 'pain and swelling',
    names:
      'diclofenac|voveran|dynapar|aceclofenac|zerodol|zerodol-p|zerodol-sp|hifenac|hifenac-p|hifenac-d|dolokind|naproxen|naprosyn|etoricoxib|nucoxia|etoshine|piroxicam|chymoral|chymoral forte|trypsin chymotrypsin|serratiopeptidase|volini|omnigel',
  },
  { te: 'కడుపు పట్టేసిన నొప్పి తగ్గడానికి', en: 'cramping stomach pain', names: 'drotaverine|drotin|drotin-m|dicyclomine|cyclopam|meftal-spas' },
  {
    te: 'బ్యాక్టీరియా ఇన్ఫెక్షన్ తగ్గడానికి',
    en: 'infections caused by bacteria',
    names:
      'amoxicillin|amoxycillin|mox|novamox|almox|augmentin|augmentin duo|amoxyclav|amoxiclav|moxikind-cv|clavam|moxclav|azithromycin|azee|azithral|zithromax|azax|cefixime|taxim-o|zifi|mahacef|cefpodoxime|cepodem|monocef-o|cefuroxime|ceftum|cephalexin|phexin|sporidex|ciprofloxacin|ciplox|cifran|ofloxacin|oflox|zanocin|levofloxacin|levomac|glevo|norfloxacin|norflox|cefadroxil|erythromycin|althrocin|clarithromycin',
  },
  {
    te: 'కడుపులో మంట, ఎసిడిటీ తగ్గడానికి',
    en: 'acidity and burning in the stomach',
    names:
      'pantoprazole|pan|pan-d|pantocid|pantocid-d|pantodac|pantop|omeprazole|omez|omez-d|ocid|rabeprazole|rablet|rablet-d|razo|razo-d|esomeprazole|nexpro|sompraz|sompraz-d|famotidine|famocid|ranitidine|rantac|aciloc|gelusil|digene|gaviscon|sucralfate|sucrafil',
  },
  { te: 'వాంతులు, వికారం తగ్గడానికి', en: 'vomiting and nausea', names: 'ondansetron|emeset|ondem|vomikind|domperidone|domstal|vomistop' },
  { te: 'విరేచనాలప్పుడు ఒంట్లో నీరు తగ్గకుండా ఉండడానికి', en: 'keeping up body water during loose motions', names: 'ors|electral|walyte' },
  { te: 'విరేచనాలు తగ్గడానికి', en: 'loose motions', names: 'racecadotril|redotil|zedott|loperamide|eldoper' },
  { te: 'మలబద్ధకం తగ్గడానికి', en: 'constipation', names: 'lactulose|duphalac|looz|cremaffin|cremaffin plus|bisacodyl|dulcolax|dulcoflex|ispaghula|sat isabgol' },
  {
    te: 'తుమ్ములు, ముక్కు కారడం, దురద లాంటి అలర్జీ తగ్గడానికి',
    en: 'allergy, such as sneezing, runny nose or itching',
    names: 'cetirizine|cetzine|zyrtec|okacet|alerid|levocetirizine|levocet|xyzal|teczine|fexofenadine|allegra|montair-lc|montek-lc|telekast-l|bilastine|bilasure|avil',
  },
  { te: 'జలుబు తగ్గడానికి', en: 'a cold', names: 'sinarest|wikoryl|cheston cold|d-cold total|vicks action' },
  { te: 'దగ్గు తగ్గడానికి', en: 'cough', names: 'dextromethorphan|grilinctus|ascoril|ascoril-d|ascoril-ls|alex|benadryl|tusq-dx|ambroxol|mucolite|koflet|honitus' },
  {
    te: 'ఆయాసం, ఊపిరి ఇబ్బంది తగ్గడానికి',
    en: 'wheezing and breathing trouble',
    names: 'salbutamol|asthalin|asthalin inhaler|ventolin|foracort|seroflo|budamate|budesonide|budecort|duolin|deriphyllin|deriphyllin retard|doxofylline',
  },
  {
    te: 'బీపీ అదుపులో ఉండడానికి',
    en: 'keeping blood pressure under control',
    names: 'amlodipine|amlong|amlokind|stamlo|telmisartan|telma|telma-h|telma-am|telmikind|tazloc|losartan|losar|olmesartan|olmesar',
  },
  {
    te: 'షుగర్ అదుపులో ఉండడానికి',
    en: 'keeping blood sugar under control',
    names:
      'metformin|glycomet|glycomet-gp|obimet|glucophage|glimepiride|amaryl|glimestar|gemer|gliclazide|diamicron|sitagliptin|januvia|istavel|janumet|vildagliptin|galvus|galvus met|teneligliptin|voglibose|lantus|mixtard|insulin glargine',
  },
  { te: 'రక్తంలో కొవ్వు (కొలెస్ట్రాల్) అదుపులో ఉండడానికి', en: 'keeping cholesterol under control', names: 'atorvastatin|atorva|tonact|lipitor|storvas|rosuvastatin|rosuvas|rozavel|crestor' },
  { te: 'థైరాయిడ్ తక్కువగా ఉన్నప్పుడు', en: 'low thyroid', names: 'levothyroxine|thyronorm|eltroxin|thyrox' },
  { te: 'ఎముకల బలానికి', en: 'bone strength', names: 'shelcal|shelcal hd|cipcal|gemcal|calcium + vitamin d3|vitamin d3|uprise-d3|d-rise|calcirol' },
  { te: 'రక్తం పెరగడానికి', en: 'low iron in the blood', names: 'iron + folic acid|orofer|orofer-xt|autrin|dexorange|livogen|fefol' },
  { te: 'విటమిన్ల లోపం తగ్గడానికి', en: 'vitamin shortage', names: 'vitamin b complex|becosules|becosules z|cobadex czs|neurobion|neurobion forte|methylcobalamin|nurokind|vitamin c|limcee|celin|zincovit|supradyn' },
  { te: 'కడుపులో పురుగులు పోవడానికి', en: 'stomach worms', names: 'albendazole|zentel|bandy' },
  { te: 'తల తిరగడం తగ్గడానికి', en: 'dizziness', names: 'betahistine|vertin|vertistar' },
]

const simplify = (s: string) => s.toLowerCase().replace(/[-\s]+/g, ' ').trim()
const BY_NAME = new Map(USES.flatMap((u) => u.names.split('|').map((n) => [simplify(n), u] as const)))

/** "Tab. Dolo-650 mg" → "dolo". Any other leftover word means it may be a different medicine: no match. */
function baseName(name: string): string {
  return simplify(
    name
      .toLowerCase()
      .replace(/^\s*(tablet|tab|t|capsule|cap|c|syrup|syp|inhaler)\b\.?\s+/, '')
      .replace(/\s*-?\s*\b\d+(\.\d+)?\s*(mg|mcg|ml|g|iu|k)?\b(\s*\/\s*\d+(\.\d+)?\s*(mg|mcg|ml)?)?/g, ' ')
      .replace(/\b(tablets?|capsules?|syrup|sr|er|xr|od|dt)\b/g, ' ')
      .replace(/[().,]/g, ' '),
  )
}

export function usualUse(name: string, lang: Lang): string | null {
  return BY_NAME.get(baseName(name))?.[lang] ?? null
}

export function purposeSentence(name: string, lang: Lang): string {
  const use = usualUse(name, lang)
  if (!use) return lang === 'te' ? 'ఇది దేనికి ఇచ్చారో మీ డాక్టర్‌ను అడగండి.' : 'Please ask your doctor what this one is for.'
  return lang === 'te' ? `ఇది సాధారణంగా ${use} ఇస్తారు.` : `It is usually given for ${use}.`
}

/**
 * Closing summary. Reads out the problem only when the doctor wrote it; never works one out from the
 * medicines, because the same medicine is given for many different problems.
 */
export function summarySentence(rx: ConfirmedPrescription, lang: Lang): string {
  const written = rx.diagnosis?.trim()
  if (written && written !== 'UNREADABLE') {
    return lang === 'te' ? `మీ సమస్య గురించి డాక్టర్ చీటీలో ఇలా రాశారు: ${written}.` : `About your problem, the doctor wrote: ${written}.`
  }
  const uses = [...new Set(rx.medicines.map((m) => usualUse(m.name, lang)).filter((u) => u !== null))]
  if (lang === 'te') {
    const head = uses.length > 0 ? `మొత్తం మీద, డాక్టర్ ఇచ్చిన మందులు సాధారణంగా వీటికి వాడతారు: ${uses.join('; ')}. ` : ''
    return `${head}మీ సమస్య పేరు చీటీలో కనిపించలేదు. అది ఏమిటో మీ డాక్టర్‌ను అడగండి.`
  }
  const head = uses.length > 0 ? `Overall, the medicines your doctor gave are usually for: ${uses.join('; ')}. ` : ''
  return `${head}I did not find the name of your problem on the prescription. Please ask your doctor what it is.`
}
