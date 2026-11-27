import type { NoticeId, QuestionId } from '../domain/flow'
import { SYMPTOM_BY_ID } from '../domain/symptoms'
import type { DemoId, Duration, Lang, Patient, Reason, ReasonId, Severity, SymptomId, Tier } from '../domain/types'

/** Every user-facing string exists in Telugu (default) and English. */
export type Dict = { te: string; en: string }

const UI = {
  appName: { te: 'స్వాస్థ్యవాణి', en: 'SwasthyaVaani' },
  banner: { te: 'ప్రోటోటైప్ – వైద్య సలహా కాదు', en: 'Prototype – not medical advice' },
  simulated: { te: 'SIMULATED', en: 'SIMULATED' },
  call108: { te: '108కి కాల్ చేయండి', en: 'Call 108' },
  langSwitch: { te: 'English', en: 'తెలుగు' },
  langSwitchLabel: { te: 'Switch to English', en: 'తెలుగులోకి మార్చండి' },
  demo: { te: 'డెమో', en: 'Demo' },
  greeting: {
    te: 'నమస్కారం, నేను స్వాస్థ్యవాణి. నేను డాక్టర్‌ని కాను, సరైన వైద్యం దగ్గరికి చేరడానికి సహాయం చేస్తాను.',
    en: 'Hello, I am SwasthyaVaani. I am not a doctor, but I will help you reach the right care.',
  },
  consent: {
    te: 'మీ మాటలను బ్రౌజర్ గుర్తిస్తుంది. మీ వివరాలు ఈ ఫోన్‌లో సేవ్ చేయవచ్చా?',
    en: 'Your browser will recognise your speech. May I save your details on this phone?',
  },
  consentNote: {
    te: 'కొన్ని బ్రౌజర్లు మాటను గుర్తించడానికి ఆన్‌లైన్ సేవను వాడతాయి. "వద్దు" అన్నా యాప్ పనిచేస్తుంది, ఏదీ సేవ్ కాదు.',
    en: 'Some browsers use an online service to recognise speech. If you say "No", the app still works and nothing is saved.',
  },
  consentYes: { te: 'అవును', en: 'Yes' },
  consentNo: { te: 'వద్దు', en: 'No' },
  whoQ: { te: 'ఈ ఇబ్బంది ఎవరికి?', en: 'Who is unwell?' },
  describeQ: { te: 'మీ ఇబ్బంది మీ మాటల్లో చెప్పండి.', en: 'Tell me the problem in your own words.' },
  describeHint: { te: 'ఉదా: "రెండు రోజులుగా జ్వరం, తలనొప్పిగా ఉంది"', en: 'e.g. "Fever for two days and a headache"' },
  micSpeak: { te: 'మాట్లాడండి', en: 'Speak' },
  micListening: { te: 'వింటున్నాను… ఆపడానికి నొక్కండి', en: 'Listening… tap to stop' },
  heard: { te: 'విన్నది:', en: 'Heard:' },
  keyboard: { te: 'టైప్ చేయండి', en: 'Type' },
  transcriptLabel: { te: 'మీరు చెప్పింది (మార్చవచ్చు)', en: 'What you said (you can edit)' },
  transcriptPlaceholder: { te: 'మీ మాటలు ఇక్కడ కనిపిస్తాయి, లేదా టైప్ చేయండి', en: 'Your words appear here, or type them' },
  continue: { te: 'ముందుకు', en: 'Continue' },
  gridTitle: { te: 'లేదా మీ ఇబ్బందిని నొక్కండి', en: 'Or tap your problem' },
  confirmQ: { te: 'నేను సరిగ్గా అర్థం చేసుకున్నానా?', en: 'Did I understand correctly?' },
  confirmIsRight: { te: 'సరేనా?', en: 'Is that right?' },
  painUnclear: { te: 'నొప్పి (ఎక్కడో చెప్పలేదు)', en: 'Pain (place not said)' },
  negatedLabel: { te: '"లేదు" అన్నవి:', en: 'You said no to:' },
  yes: { te: 'అవును', en: 'Yes' },
  no: { te: 'కాదు', en: 'No' },
  sayAgain: { te: 'మళ్లీ చెప్పండి', en: 'Say again' },
  editText: { te: 'మార్చండి', en: 'Edit' },
  remove: { te: 'తీసివేయండి', en: 'Remove' },
  clarifyQ: { te: 'నొప్పి ఎక్కడ ఉంది?', en: 'Where is the pain?' },
  clarifyOther: { te: 'వేరే చోట', en: 'Somewhere else' },
  progress: { te: 'ప్రశ్న {n}/{total}', en: 'Question {n} of {total}' },
  disclaimer: { te: 'ఇది రోగ నిర్ధారణ కాదు.', en: 'This is not a diagnosis.' },
  simulatedRules: {
    te: 'ఈ నియమాలు నమూనా (SIMULATED) మాత్రమే – వైద్యపరంగా ధృవీకరించలేదు.',
    en: 'These rules are SIMULATED – not clinically validated.',
  },
  why: { te: 'ఎందుకు ఈ సలహా?', en: 'Why this guidance?' },
  misheard: { te: 'నేను అలా చెప్పలేదు', en: 'That’s not what I said' },
  warningTitle: { te: 'ఇవి కనిపిస్తే వెంటనే 108కి కాల్ చేయండి:', en: 'Call 108 immediately if you notice:' },
  homeCareTitle: { te: 'ఇంట్లో జాగ్రత్తలు:', en: 'Care at home:' },
  phcTitle: { te: 'దగ్గరలోని ఆరోగ్య కేంద్రాలు (నమూనా – SIMULATED)', en: 'Nearby health centres (sample – SIMULATED)' },
  summary: { te: 'సారాంశం', en: 'Summary' },
  sumPatient: { te: 'ఎవరికి', en: 'Who' },
  sumSymptoms: { te: 'లక్షణాలు', en: 'Symptoms' },
  sumDuration: { te: 'ఎప్పటి నుంచి', en: 'Duration' },
  sumSeverity: { te: 'తీవ్రత', en: 'Severity' },
  sumNext: { te: 'తదుపరి అడుగు', en: 'Next step' },
  notAsked: { te: 'అడగలేదు', en: 'Not asked' },
  replay: { te: 'మళ్లీ వినండి', en: 'Listen again' },
  restart: { te: 'మళ్లీ మొదలు', en: 'Start over' },
  deleteData: { te: 'నా వివరాలు తొలగించు', en: 'Delete my data' },
  demoTitle: { te: 'డెమో దృశ్యాలు (SIMULATED)', en: 'Demo scenarios (SIMULATED)' },
  demoHint: { te: 'మైక్ లేకుండా ప్రతి మార్గాన్ని చూడండి', en: 'See every pathway without a microphone' },
  close: { te: 'మూసివేయి', en: 'Close' },
  voiceMissing: { te: 'ఈ పరికరంలో తెలుగు వాయిస్ లేదు – దయచేసి చదవండి.', en: 'No English voice on this device – please read the text.' },
} satisfies Record<string, Dict>

export type UiKey = keyof typeof UI

export function t(lang: Lang, key: UiKey, params: Record<string, string | number> = {}): string {
  return UI[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`))
}

export const PATIENT_LABELS: Record<Patient, Dict & { icon: string }> = {
  self: { icon: '🙋', te: 'నాకు', en: 'Me' },
  child: { icon: '🧒', te: 'పిల్లలకు', en: 'A child' },
  elderly: { icon: '👵', te: 'పెద్దవారికి', en: 'An elderly person' },
  pregnant: { icon: '🤰', te: 'గర్భిణీ స్త్రీకి', en: 'A pregnant woman' },
}

export const QUESTIONS: Record<QuestionId, Dict> = {
  breathing: { te: 'ఊపిరి ఆడటం కష్టంగా ఉందా?', en: 'Is it hard to breathe?' },
  chestOrDizzy: {
    te: 'ఛాతీ నొప్పి, బరువు, కళ్ళు తిరగడం లేదా స్పృహ తప్పడం ఉందా?',
    en: 'Any chest pain, heaviness, dizziness or fainting?',
  },
  duration: { te: 'ఎప్పటి నుంచి ఉంది?', en: 'Since when?' },
  severity: { te: 'ఎంత ఇబ్బందిగా ఉంది?', en: 'How bad is it?' },
}

export const DURATION_LABELS: Record<Duration | 'unknown', Dict> = {
  today: { te: 'ఈరోజు', en: 'Today' },
  days2to3: { te: '2–3 రోజులు', en: '2–3 days' },
  over3: { te: '3 రోజులకు పైగా', en: 'Over 3 days' },
  unknown: { te: 'తెలియదు', en: 'Don’t know' },
}

export const SEVERITY_LABELS: Record<Severity | 'unknown', Dict> = {
  mild: { te: 'తక్కువ', en: 'Mild' },
  moderate: { te: 'మధ్యస్థం', en: 'Medium' },
  severe: { te: 'ఎక్కువ', en: 'Severe' },
  unknown: { te: 'తెలియదు', en: 'Don’t know' },
}

export const YESNO_LABELS = {
  yes: { te: 'అవును', en: 'Yes' },
  no: { te: 'లేదు', en: 'No' },
  unknown: { te: 'తెలియదు', en: 'Don’t know' },
} satisfies Record<string, Dict>

export const TIERS: Record<Tier, { icon: string; title: Dict; message: Dict; next: Dict }> = {
  emergency: {
    icon: '🚨',
    title: { te: 'అత్యవసరం', en: 'Emergency' },
    message: {
      te: 'ఇది అత్యవసరం కావచ్చు. వెంటనే 108కి కాల్ చేయండి లేదా దగ్గరలో ఉన్నవారి సహాయం తీసుకోండి.',
      en: 'This may be an emergency. Call 108 now or get help from someone nearby.',
    },
    next: { te: 'వెంటనే 108కి కాల్ చేయండి', en: 'Call 108 now' },
  },
  urgent: {
    icon: '⚠️',
    title: { te: 'త్వరగా డాక్టర్‌ను కలవండి', en: 'See a doctor soon' },
    message: {
      te: 'త్వరగా దగ్గరలోని ప్రాథమిక ఆరోగ్య కేంద్రంలో డాక్టర్‌ని కలవండి.',
      en: 'Please see a doctor soon at your nearest primary health centre.',
    },
    next: { te: 'ఈరోజే లేదా రేపు PHCలో డాక్టర్‌ని కలవండి', en: 'See a PHC doctor today or tomorrow' },
  },
  nonurgent: {
    icon: '✅',
    title: { te: 'సాధారణం', en: 'Non-urgent' },
    message: {
      te: 'విశ్రాంతి తీసుకోండి, నీళ్లు ఎక్కువగా తాగండి. లక్షణాలు ఎక్కువైతే డాక్టర్‌ని కలవండి.',
      en: 'Rest and drink plenty of fluids. If symptoms get worse, see a doctor.',
    },
    next: { te: 'ఇంట్లో విశ్రాంతి, లక్షణాలు గమనించండి', en: 'Rest at home and watch your symptoms' },
  },
}

export const HOME_CARE: Dict[] = [
  { te: 'విశ్రాంతి తీసుకోండి', en: 'Rest' },
  { te: 'నీళ్లు, ద్రవాలు ఎక్కువగా తాగండి', en: 'Drink plenty of water and fluids' },
  { te: '3 రోజుల్లో తగ్గకపోతే డాక్టర్‌ని కలవండి', en: 'See a doctor if not better in 3 days' },
]

export const WARNING_SIGNS: Dict[] = [
  { te: 'ఊపిరి ఆడకపోవడం', en: 'Trouble breathing' },
  { te: 'ఛాతీ నొప్పి లేదా బరువు', en: 'Chest pain or heaviness' },
  { te: 'స్పృహ తప్పడం లేదా ఫిట్స్', en: 'Fainting or fits' },
]

/** Clearly fictional sample centres (SIMULATED). Never present these as real facilities. */
export const SAMPLE_PHCS: Dict[] = [
  { te: 'నమూనా PHC – ఎ (కల్పితం) · 2 కి.మీ.', en: 'Sample PHC – A (fictional) · 2 km' },
  { te: 'నమూనా PHC – బి (కల్పితం) · 5 కి.మీ.', en: 'Sample PHC – B (fictional) · 5 km' },
]

export const NOTICES: Record<NoticeId, Dict> = {
  notUnderstood: {
    te: 'అర్థం కాలేదు. మళ్లీ చెప్పండి లేదా కింద ఉన్న బొమ్మను నొక్కండి.',
    en: 'I didn’t understand. Please say it again or tap a picture below.',
  },
  noise: {
    te: 'శబ్దం ఎక్కువగా ఉంది, నిశ్శబ్ద ప్రదేశంలో మళ్లీ చెప్పండి.',
    en: 'It’s too noisy. Please move to a quiet place and say it again.',
  },
  silence: { te: 'చెప్పండి, నేను వింటున్నాను.', en: 'Go ahead, I’m listening.' },
  permissionDenied: {
    te: 'మైక్రోఫోన్ అనుమతి లేదు. టైప్ చేయండి లేదా బొమ్మను నొక్కండి.',
    en: 'The microphone is blocked or missing. Please type or tap a picture.',
  },
  unsupported: {
    te: 'ఈ బ్రౌజర్‌లో మాట గుర్తింపు లేదు. టైప్ చేయండి లేదా బొమ్మను నొక్కండి.',
    en: 'Voice recognition is not available in this browser. Please type or tap a picture.',
  },
  network: {
    te: 'ఇంటర్నెట్ లేదు – మాట గుర్తింపు పని చేయదు. టైప్ చేయండి లేదా బొమ్మను నొక్కండి.',
    en: 'No internet – voice recognition needs a connection. Please type or tap a picture.',
  },
  lowConfidence: {
    te: 'సరిగ్గా వినిపించలేదు – దయచేసి సరిచూసి "ముందుకు" నొక్కండి.',
    en: 'I didn’t hear clearly – please check the text and tap Continue.',
  },
  reask: { te: 'అర్థం కాలేదు, మళ్లీ చెప్పండి లేదా బటన్ నొక్కండి.', en: 'Sorry, I didn’t catch that. Say it again or tap a button.' },
  storageFailed: { te: 'వివరాలు సేవ్ కాలేదు. యాప్ మామూలుగానే పనిచేస్తుంది.', en: 'Could not save your details. The app still works.' },
  deleted: { te: 'మీ వివరాలు తొలగించాం.', en: 'Your data has been deleted.' },
}

export const DEMO_LABELS: Record<DemoId, Dict> = {
  emergency: { te: 'అత్యవసరం', en: 'Emergency' },
  urgent: { te: 'త్వరగా', en: 'Urgent' },
  nonurgent: { te: 'సాధారణం', en: 'Non-urgent' },
  negation: { te: '"లేదు" పరీక్ష', en: 'Negation check' },
}

const REASONS: Record<ReasonId, Dict> = {
  'emergency.symptom': { te: '"{symptom}" అని చెప్పారు – ఇది అత్యవసర లక్షణం', en: 'You mentioned "{symptom}" – an emergency sign' },
  'emergency.breathing_yes': { te: 'ఊపిరి ఇబ్బంది ఉందని చెప్పారు', en: 'You said breathing is difficult' },
  'emergency.breathing_unknown': {
    te: 'ఊపిరి గురించి "తెలియదు" అన్నారు – జాగ్రత్త కోసం అత్యవసరంగా పరిగణించాం',
    en: 'You weren’t sure about breathing – treated as an emergency to be safe',
  },
  'emergency.chest_yes': { te: 'ఛాతీ నొప్పి / కళ్ళు తిరగడం ఉందని చెప్పారు', en: 'You said there is chest pain, dizziness or fainting' },
  'emergency.chest_unknown': {
    te: 'ఛాతీ నొప్పి గురించి "తెలియదు" అన్నారు – జాగ్రత్త కోసం అత్యవసరంగా పరిగణించాం',
    en: 'You weren’t sure about chest pain – treated as an emergency to be safe',
  },
  'urgent.severity_severe': { te: 'ఇబ్బంది ఎక్కువగా ఉందన్నారు', en: 'You said it is severe' },
  'urgent.severity_unknown': { te: 'ఇబ్బంది ఎంత ఉందో తెలియదన్నారు – జాగ్రత్త కోసం', en: 'You weren’t sure how bad it is – to be safe' },
  'urgent.duration_over3': { te: '3 రోజులకు పైగా ఉంది', en: 'It has lasted more than 3 days' },
  'urgent.duration_unknown': { te: 'ఎప్పటి నుంచో తెలియదన్నారు – జాగ్రత్త కోసం', en: 'You weren’t sure how long – to be safe' },
  'urgent.gi_weakness': { te: 'వాంతులు లేదా విరేచనాలతో పాటు నీరసం', en: 'Vomiting or diarrhoea with weakness' },
  'urgent.fever_vulnerable': { te: 'పిల్లలకు లేదా గర్భిణీకి జ్వరం', en: 'Fever in a child or pregnant woman' },
  'nonurgent.default': {
    te: 'అత్యవసర లేదా త్వరిత లక్షణాలు ఏవీ లేవు; తక్కువ ఇబ్బంది, 3 రోజుల లోపు',
    en: 'No emergency or urgent signs; mild and under 3 days',
  },
}

export function symptomLabel(id: SymptomId, lang: Lang): string {
  return SYMPTOM_BY_ID[id].label[lang]
}

export function reasonText(reason: Reason, lang: Lang): string {
  const symptom = reason.symptom ? symptomLabel(reason.symptom, lang) : ''
  return REASONS[reason.id][lang].replace('{symptom}', symptom)
}

/** Spoken read-back on the Confirm screen, e.g. "జ్వరం, తలనొప్పి, 2–3 రోజులు. సరేనా?" */
export function readBack(
  symptoms: readonly SymptomId[],
  uncertainPain: boolean,
  duration: Duration | 'unknown' | undefined,
  lang: Lang,
): string {
  const parts = symptoms.map((s) => symptomLabel(s, lang))
  if (uncertainPain) parts.push(t(lang, 'painUnclear'))
  if (duration && duration !== 'unknown') parts.push(DURATION_LABELS[duration][lang])
  return `${parts.join(', ')}. ${t(lang, 'confirmIsRight')}`
}
