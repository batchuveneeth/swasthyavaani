import { isEmergencySymptom } from './symptoms'
import type { Answers, Patient, Reason, SymptomId, TriageResult } from './types'

export interface TriageInput {
  patient: Patient | null
  symptoms: readonly SymptomId[]
  answers: Answers
}

/**
 * SIMULATED triage rules: for demonstrating the interaction only, NOT clinically validated.
 *
 * Rules are checked in order and the first tier with any matching condition wins:
 *   1. Emergency: an emergency symptom, breathing / chest-or-dizziness answered "yes" or "don't know",
 *      or fever with a stiff neck
 *   2. Urgent: severe or unknown severity, over 3 days or unknown duration,
 *      vomiting/diarrhoea with weakness, fever in a child, pregnant woman or elderly person,
 *      headache/stomach pain/vomiting in pregnancy, vomiting/diarrhoea in a child,
 *      an injury with vomiting or headache (or any injury in an elderly person),
 *      high BP with headache or in pregnancy, fever with a rash,
 *      or dehydration in a child/elderly person or with vomiting/diarrhoea
 *   3. Non-urgent: everything else
 *
 * An answer that is `undefined` has not been asked yet and is ignored; `'unknown'`
 * ("don't know") always counts as the cautious value.
 */
export function triage({ patient, symptoms, answers }: TriageInput): TriageResult {
  const emergency: Reason[] = symptoms
    .filter(isEmergencySymptom)
    .map((symptom) => ({ id: 'emergency.symptom', symptom }))
  if (answers.breathing === 'yes') emergency.push({ id: 'emergency.breathing_yes' })
  if (answers.breathing === 'unknown') emergency.push({ id: 'emergency.breathing_unknown' })
  if (answers.chestOrDizzy === 'yes') emergency.push({ id: 'emergency.chest_yes' })
  if (answers.chestOrDizzy === 'unknown') emergency.push({ id: 'emergency.chest_unknown' })
  const has = (id: SymptomId) => symptoms.includes(id)
  if (has('fever') && has('neck_stiffness')) emergency.push({ id: 'emergency.fever_neck_stiffness' })
  if (emergency.length > 0) return { tier: 'emergency', reasons: emergency }

  const urgent: Reason[] = []
  if (answers.severity === 'severe') urgent.push({ id: 'urgent.severity_severe' })
  if (answers.severity === 'unknown') urgent.push({ id: 'urgent.severity_unknown' })
  if (answers.duration === 'over3') urgent.push({ id: 'urgent.duration_over3' })
  if (answers.duration === 'unknown') urgent.push({ id: 'urgent.duration_unknown' })
  if ((has('vomiting') || has('diarrhoea')) && has('weakness')) urgent.push({ id: 'urgent.gi_weakness' })
  if (has('fever') && (patient === 'child' || patient === 'pregnant')) urgent.push({ id: 'urgent.fever_vulnerable' })
  if (patient === 'pregnant' && (has('headache') || has('stomach_pain') || has('vomiting'))) urgent.push({ id: 'urgent.pregnancy_warning' })
  if (patient === 'child' && (has('vomiting') || has('diarrhoea'))) urgent.push({ id: 'urgent.child_dehydration' })
  if (has('injury') && (has('vomiting') || has('headache'))) urgent.push({ id: 'urgent.injury_warning' })
  if (patient === 'elderly' && has('fever')) urgent.push({ id: 'urgent.elderly_fever' })
  if (has('high_bp') && (has('headache') || patient === 'pregnant')) urgent.push({ id: 'urgent.bp_warning' })
  if (has('fever') && has('rash')) urgent.push({ id: 'urgent.fever_rash' })
  if (
    has('dehydration') &&
    (patient === 'child' || patient === 'elderly' || has('vomiting') || has('diarrhoea'))
  ) {
    urgent.push({ id: 'urgent.dehydration_risk' })
  }
  if (patient === 'elderly' && has('injury')) urgent.push({ id: 'urgent.elderly_injury' })
  if (urgent.length > 0) return { tier: 'urgent', reasons: urgent }

  return { tier: 'nonurgent', reasons: [{ id: 'nonurgent.default' }] }
}
