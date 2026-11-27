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
 *   1. Emergency: an emergency symptom, or breathing / chest-or-dizziness answered "yes" or "don't know"
 *   2. Urgent: severe or unknown severity, over 3 days or unknown duration,
 *      vomiting/diarrhoea with weakness, fever in a child, pregnant woman or elderly person,
 *      headache/stomach pain/vomiting in pregnancy, vomiting/diarrhoea in a child,
 *      or an injury with vomiting or headache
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
  if (emergency.length > 0) return { tier: 'emergency', reasons: emergency }

  const has = (id: SymptomId) => symptoms.includes(id)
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
  if (urgent.length > 0) return { tier: 'urgent', reasons: urgent }

  return { tier: 'nonurgent', reasons: [{ id: 'nonurgent.default' }] }
}
