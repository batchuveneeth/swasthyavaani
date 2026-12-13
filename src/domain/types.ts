export type Lang = 'te' | 'en'

export type Patient = 'self' | 'child' | 'elderly' | 'pregnant'

export type Duration = 'today' | 'days2to3' | 'over3'
export type Severity = 'mild' | 'moderate' | 'severe'
export type YesNo = 'yes' | 'no' | 'unknown'
export type Tier = 'emergency' | 'urgent' | 'nonurgent'

export type SymptomId =
  | 'fever'
  | 'headache'
  | 'cough'
  | 'cold'
  | 'stomach_pain'
  | 'vomiting'
  | 'diarrhoea'
  | 'weakness'
  | 'body_pain'
  | 'injury'
  | 'dizziness'
  | 'breathing'
  | 'chest_pain'
  | 'fainting'
  | 'seizure'
  | 'bleeding'
  | 'face_droop'
  | 'slurred_speech'
  | 'snake_bite'
  | 'poison'
  | 'severe_injury'
  | 'stroke'
  | 'self_harm'
  | 'vomiting_blood'
  | 'allergic_swelling'
  | 'sudden_severe_headache'
  | 'neck_stiffness'
  | 'rash'
  | 'high_bp'
  | 'dehydration'

/** Answers to the follow-up questions. `undefined` = not asked yet; `'unknown'` = user said "don't know". */
export interface Answers {
  breathing?: YesNo
  chestOrDizzy?: YesNo
  duration?: Duration | 'unknown'
  severity?: Severity | 'unknown'
}

export type ReasonId =
  | 'emergency.symptom'
  | 'emergency.breathing_yes'
  | 'emergency.breathing_unknown'
  | 'emergency.chest_yes'
  | 'emergency.chest_unknown'
  | 'emergency.fever_neck_stiffness'
  | 'urgent.severity_severe'
  | 'urgent.severity_unknown'
  | 'urgent.duration_over3'
  | 'urgent.duration_unknown'
  | 'urgent.gi_weakness'
  | 'urgent.fever_vulnerable'
  | 'urgent.pregnancy_warning'
  | 'urgent.child_dehydration'
  | 'urgent.injury_warning'
  | 'urgent.elderly_fever'
  | 'urgent.bp_warning'
  | 'urgent.fever_rash'
  | 'urgent.dehydration_risk'
  | 'urgent.elderly_injury'
  | 'nonurgent.default'
  | 'ai.raised'

export interface Reason {
  id: ReasonId
  symptom?: SymptomId
}

export interface TriageResult {
  tier: Tier
  reasons: Reason[]
}

export type DemoId = 'emergency' | 'blood' | 'urgent' | 'nonurgent' | 'negation' | 'ai'
