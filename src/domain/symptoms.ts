import { normalize } from './normalize'
import type { SymptomId } from './types'

export interface SymptomDef {
  id: SymptomId
  /** Emergency sign: its presence alone sends the user to the Emergency pathway. */
  emergency: boolean
  icon: string
  label: { te: string; en: string }
  /** Telugu spellings (incl. dialect variants), transliterations and English words. */
  variants: string[]
}

/**
 * SIMULATED symptom dictionary for the prototype. Not clinically validated.
 * Variants are matched against normalised text: Telugu as substrings (so suffixes match),
 * Latin as whole words.
 */
const RAW_SYMPTOMS: SymptomDef[] = [
  {
    id: 'fever', emergency: false, icon: '🤒', label: { te: 'జ్వరం', en: 'Fever' },
    variants: ['జ్వరం', 'జ్వరము', 'జ్వరమ్', 'జొరం', 'ఫీవర్', 'ఒళ్ళు వేడి', 'ఒళ్లు వేడి', 'ఒంటి వేడి', 'టెంపరేచర్', 'fever', 'temperature', 'jwaram', 'jvaram'],
  },
  {
    id: 'headache', emergency: false, icon: '🤕', label: { te: 'తలనొప్పి', en: 'Headache' },
    variants: ['తలనొప్పి', 'తల నొప్పి', 'తలపోటు', 'హెడేక్', 'headache', 'head ache', 'head pain', 'talanoppi'],
  },
  {
    id: 'cough', emergency: false, icon: '😮‍💨', label: { te: 'దగ్గు', en: 'Cough' },
    variants: ['దగ్గు', 'కాఫ్', 'cough', 'coughing', 'daggu'],
  },
  {
    id: 'cold', emergency: false, icon: '🤧', label: { te: 'జలుబు', en: 'Cold' },
    variants: ['జలుబు', 'ముక్కు కారడం', 'ముక్కు కారుతోంది', 'కోల్డ్', 'cold', 'runny nose', 'jalubu'],
  },
  {
    id: 'stomach_pain', emergency: false, icon: '🫃', label: { te: 'కడుపు నొప్పి', en: 'Stomach pain' },
    variants: ['కడుపు నొప్పి', 'కడుపునొప్పి', 'కడుపులో నొప్పి', 'పొట్ట నొప్పి', 'stomach pain', 'stomach ache', 'stomachache', 'abdominal pain', 'kadupu noppi'],
  },
  {
    id: 'vomiting', emergency: false, icon: '🤮', label: { te: 'వాంతులు', en: 'Vomiting' },
    variants: ['వాంతులు', 'వాంతి', 'వామిటింగ్', 'vomiting', 'vomit', 'vomits', 'throwing up', 'vanthulu'],
  },
  {
    id: 'diarrhoea', emergency: false, icon: '🚽', label: { te: 'విరేచనాలు', en: 'Diarrhoea' },
    variants: ['విరేచనాలు', 'విరోచనాలు', 'నీళ్ల విరేచనాలు', 'మోషన్స్', 'loose motions', 'loose motion', 'diarrhoea', 'diarrhea', 'motions'],
  },
  {
    id: 'weakness', emergency: false, icon: '😩', label: { te: 'నీరసం', en: 'Weakness' },
    variants: ['నీరసం', 'నీరసము', 'నీరసంగా', 'బలహీనం', 'బలహీనంగా', 'నిస్సత్తువ', 'weakness', 'weak', 'tired', 'neerasam'],
  },
  {
    id: 'body_pain', emergency: false, icon: '🦴', label: { te: 'ఒళ్ళు నొప్పులు', en: 'Body pain' },
    variants: ['ఒళ్ళు నొప్పులు', 'ఒళ్లు నొప్పులు', 'ఒంటి నొప్పులు', 'కీళ్ల నొప్పులు', 'body pain', 'body pains', 'body ache', 'joint pain'],
  },
  {
    id: 'injury', emergency: false, icon: '🩹', label: { te: 'గాయం / దెబ్బ', en: 'Injury' },
    variants: ['గాయం', 'గాయము', 'దెబ్బ', 'injury', 'injured', 'wound', 'cut'],
  },
  {
    id: 'dizziness', emergency: true, icon: '😵‍💫', label: { te: 'కళ్ళు తిరగడం', en: 'Dizziness' },
    variants: ['కళ్ళు తిర', 'కళ్లు తిర', 'తల తిర', 'కళ్ళు తిరుగ', 'dizziness', 'dizzy', 'giddiness', 'giddy'],
  },
  {
    id: 'breathing', emergency: true, icon: '🫁', label: { te: 'ఊపిరి ఇబ్బంది', en: 'Breathing difficulty' },
    variants: [
      'ఊపిరి ఆడటం లేదు', 'ఊపిరి ఆడట్లేదు', 'ఊపిరి ఆడడం లేదు', 'ఊపిరి అందడం లేదు', 'ఊపిరి అందట్లేదు',
      'ఊపిరి ఆడటంలేదు', 'ఊపిరి ఆడడంలేదు', 'ఊపిరి అందటం లేదు', 'ఊపిరి అందటంలేదు', 'ఊపిరి సరిగా ఆడటం లేదు', 'ఊపిరి సరిగ్గా ఆడటం లేదు',
      'hard to breathe', 'difficult to breathe', 'unable to breathe', 'not able to breathe', 'not breathing',
      'ఊపిరి ఇబ్బంది', 'ఊపిరి కష్టం', 'ఊపిరి తీసుకోవడం కష్టం', 'శ్వాస తీసుకోవడం కష్టం', 'శ్వాస ఇబ్బంది', 'ఆయాసం',
      'breathing problem', 'breathing difficulty', 'breathing trouble', 'difficulty breathing', 'trouble breathing',
      "can't breathe", 'cannot breathe', 'short of breath', 'shortness of breath', 'breathless', 'breathlessness',
    ],
  },
  {
    id: 'chest_pain', emergency: true, icon: '💔', label: { te: 'ఛాతీ నొప్పి / బరువు', en: 'Chest pain / heaviness' },
    variants: [
      'ఛాతీ నొప్పి', 'ఛాతి నొప్పి', 'ఛాతీలో నొప్పి', 'ఛాతిలో నొప్పి', 'ఛాతీ బరువు', 'ఛాతీలో బరువు', 'ఛాతిలో బరువు',
      'గుండె నొప్పి', 'గుండెలో నొప్పి', 'గుండెలో బరువు', 'గుండె బరువు', 'గుండె పట్టేసినట్లు', 'గుండెపోటు', 'గుండె పోటు',
      'chest pain', 'chest heaviness', 'chest tightness', 'heavy chest', 'heart pain', 'heart attack',
    ],
  },
  {
    id: 'fainting', emergency: true, icon: '😶', label: { te: 'స్పృహ తప్పడం', en: 'Fainting / unconscious' },
    variants: [
      'స్పృహ తప్ప', 'స్పృహ లేదు', 'స్పృహ కోల్పో', 'స్పృహలో లేరు', 'స్పృహలో లేడు', 'స్పృహలో లేదు', 'స్పృహ లేకుండా',
      'కళ్ళు తిరిగి పడిపో', 'కళ్లు తిరిగి పడిపో', 'పలకడం లేదు',
      'fainted', 'fainting', 'faint', 'unconscious', 'passed out', 'not responding', 'unresponsive',
    ],
  },
  {
    id: 'seizure', emergency: true, icon: '⚡', label: { te: 'ఫిట్స్ / మూర్ఛ', en: 'Seizure / fits' },
    variants: ['ఫిట్స్', 'మూర్ఛ', 'మూర్చ', 'fits', 'seizure', 'seizures', 'convulsion', 'convulsions'],
  },
  {
    id: 'bleeding', emergency: true, icon: '🩸', label: { te: 'ఎక్కువ రక్తస్రావం', en: 'Heavy bleeding' },
    variants: ['రక్తస్రావం', 'రక్తం ఎక్కువగా పోతోంది', 'రక్తం పోతోంది', 'రక్తం కారుతోంది', 'రక్తం ఆగడం లేదు', 'heavy bleeding', 'bleeding heavily', 'bleeding a lot', 'bleeding'],
  },
  {
    id: 'face_droop', emergency: true, icon: '😐', label: { te: 'ముఖం వంకర', en: 'Face drooping' },
    variants: ['మూతి వంకర', 'ముఖం వంకర', 'మొహం వంకర', 'face droop', 'face drooping', 'drooping face'],
  },
  {
    id: 'slurred_speech', emergency: true, icon: '🗣️', label: { te: 'మాట ముద్దగా రావడం', en: 'Slurred speech' },
    variants: ['మాట ముద్ద', 'మాట తడబడ', 'మాట రావడం లేదు', 'మాటలు రావడం లేదు', 'slurred speech', 'slurring', "can't speak", 'cannot speak'],
  },
  {
    id: 'snake_bite', emergency: true, icon: '🐍', label: { te: 'పాము కాటు', en: 'Snake bite' },
    variants: ['పాము కాటు', 'పాము కరిచ', 'పాము కుట్ట', 'snake bite', 'snakebite', 'snake bit'],
  },
  {
    id: 'poison', emergency: true, icon: '☠️', label: { te: 'విషం / పురుగుల మందు', en: 'Poison / pesticide' },
    variants: ['పురుగుల మందు', 'పురుగు మందు', 'ఎలుకల మందు', 'విషం', 'poison', 'poisoning', 'pesticide'],
  },
  {
    id: 'severe_injury', emergency: true, icon: '🚑', label: { te: 'తీవ్రమైన గాయం / కాలిన గాయం', en: 'Severe injury / burn' },
    variants: ['తీవ్ర గాయం', 'తీవ్రమైన గాయం', 'పెద్ద గాయం', 'కాలిన గాయ', 'కాలిపోయ', 'యాక్సిడెంట్', 'ప్రమాదం జరిగ', 'severe injury', 'burn', 'burns', 'accident'],
  },
  {
    id: 'stroke', emergency: true, icon: '🧠', label: { te: 'పక్షవాతం లక్షణాలు (ఒక వైపు బలహీనత)', en: 'Stroke signs (one-sided weakness)' },
    variants: [
      'పక్షవాతం', 'చేయి పడిపోయ', 'కాలు పడిపోయ', 'చెయ్యి పడిపోయ', 'చచ్చుబడ',
      'stroke', 'paralysis', 'paralysed', 'paralyzed', 'suddenly weak', 'one side weak', 'one-sided weakness', 'arm weakness',
    ],
  },
  {
    id: 'self_harm', emergency: true, icon: '🆘', label: { te: 'తనకు హాని చేసుకోవాలనే ఆలోచనలు', en: 'Thoughts of self-harm' },
    variants: [
      'చనిపోవాలని', 'చచ్చిపోవాలని', 'ఆత్మహత్య', 'బతకాలని లేదు', 'బ్రతకాలని లేదు',
      'kill myself', 'suicide', 'suicidal', 'end my life', 'want to die', 'self harm', 'hurt myself',
    ],
  },
  {
    id: 'vomiting_blood', emergency: true, icon: '🩸', label: { te: 'వాంతుల్లో రక్తం', en: 'Blood in vomit' },
    variants: ['వాంతుల్లో రక్తం', 'వాంతిలో రక్తం', 'రక్తం వాంతులు', 'vomit blood', 'vomiting blood', 'blood in vomit'],
  },
  {
    id: 'allergic_swelling', emergency: true, icon: '😰', label: { te: 'పెదవులు / గొంతు వాచడం', en: 'Lip / throat swelling' },
    variants: [
      'పెదవులు వాచి', 'పెదవి వాచి', 'నాలుక వాచి', 'గొంతు వాచి', 'ముఖం వాచి',
      'swollen lips', 'lip swelling', 'tongue swelling', 'throat swelling', 'allergic swelling', 'anaphylaxis',
    ],
  },
  {
    id: 'sudden_severe_headache', emergency: true, icon: '🤕', label: { te: 'అకస్మాత్తుగా తీవ్రమైన తలనొప్పి', en: 'Sudden severe headache' },
    variants: [
      'అకస్మాత్తుగా తీవ్రమైన తలనొప్పి', 'అకస్మాత్తుగా తలనొప్పి', 'ఒక్కసారిగా తలనొప్పి',
      'sudden severe headache', 'thunderclap headache', 'worst headache', 'sudden headache',
    ],
  },
  {
    id: 'neck_stiffness', emergency: false, icon: '🦵', label: { te: 'మెడ బిగుసుకుపోవడం', en: 'Stiff neck' },
    variants: ['మెడ బిగుసుకు', 'మెడ బిగువు', 'మెడ తిరగడం లేదు', 'stiff neck', 'neck stiffness'],
  },
  {
    id: 'rash', emergency: false, icon: '🔴', label: { te: 'దద్దుర్లు', en: 'Rash' },
    variants: ['దద్దుర్లు', 'దద్దురు', 'చర్మంపై దద్దుర్లు', 'rash', 'skin rash'],
  },
  {
    id: 'high_bp', emergency: false, icon: '💓', label: { te: 'బీపీ ఎక్కువ', en: 'High BP' },
    variants: [
      'బీపీ ఎక్కువ', 'బి పి ఎక్కువ', 'bp ఎక్కువ', 'రక్తపోటు ఎక్కువ',
      'high blood pressure', 'high bp', 'bp high', 'blood pressure high',
    ],
  },
  {
    id: 'dehydration', emergency: false, icon: '💧', label: { te: 'నీరు తాగడం లేదు', en: 'Dehydration' },
    variants: [
      'నీరు తాగడం లేదు', 'నీళ్లు తాగడం లేదు', 'నీళ్ళు తాగడం లేదు',
      'ఒంట్లో నీరు తగ్గ', 'ఒళ్ళో నీరు తగ్గ', 'dehydration', 'dehydrated',
    ],
  },
]

export const SYMPTOMS: readonly SymptomDef[] = RAW_SYMPTOMS.map((s) => ({
  ...s,
  variants: s.variants.map(normalize),
}))

export const SYMPTOM_BY_ID = Object.fromEntries(SYMPTOMS.map((s) => [s.id, s])) as Record<SymptomId, SymptomDef>

export function isEmergencySymptom(id: SymptomId): boolean {
  return SYMPTOM_BY_ID[id].emergency
}

/** Emergency signs the follow-up questions always ask about again (breathing; chest/dizziness/fainting). */
const REASKED_BY_FOLLOWUP: ReadonlySet<SymptomId> = new Set(['breathing', 'chest_pain', 'dizziness', 'fainting'])

/**
 * Whether a negation word may cancel this symptom. Safety rule: an emergency sign that no later
 * question re-asks (bleeding, blood in vomit, throat swelling, sudden severe headache, fits,
 * snake bite, poison, stroke, severe injury, self-harm) is never
 * dropped because of a nearby "లేదు"/"no"; a false alarm is safer than a missed emergency.
 */
export function isNegatable(id: SymptomId): boolean {
  return !SYMPTOM_BY_ID[id].emergency || REASKED_BY_FOLLOWUP.has(id)
}

/** Icons shown when voice keeps failing (3 failures, unsupported browser, not understood). */
export const GRID_SYMPTOMS: readonly SymptomId[] = [
  'fever', 'headache', 'cough', 'stomach_pain', 'vomiting', 'chest_pain', 'breathing', 'injury',
]

/** Options when the user mentions pain without saying where. */
export const PAIN_LOCATIONS: readonly SymptomId[] = ['headache', 'stomach_pain', 'chest_pain', 'body_pain']

/** Generic pain words: flagged as "uncertain" when not part of a known symptom phrase. */
export const GENERIC_PAIN = ['నొప్పి', 'నొప్పులు', 'పోటు', 'pain', 'pains', 'ache', 'noppi'].map(normalize)
