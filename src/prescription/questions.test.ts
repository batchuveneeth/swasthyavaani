import { describe, expect, it } from 'vitest'
import { answerFromPrescription } from './questions'
import { parseFrequency } from './frequency'
import type { ConfirmedMedicine, ConfirmedPrescription } from './types'

const med = (name: string, frequency: string, food_timing: string): ConfirmedMedicine => ({
  id: name,
  name,
  strength: '650mg',
  form: 'Tab',
  dose: '1 Tab',
  frequency,
  parsed_schedule: parseFrequency(frequency),
  food_timing,
  duration_days: 3,
  instructions: '',
})

const rx: ConfirmedPrescription = {
  prescription_id: 'rx1',
  doctor: 'Dr. K',
  clinic: '',
  date: '',
  patient_name: null,
  patient_age: null,
  diagnosis: null,
  readers_used: { primary: 'x', secondary: null, fallback_triggered: false },
  medicines: [med('Paracetamol', '1-0-1', 'after_food'), med('Cetirizine', '0-0-1', 'any')],
  confirmed_at: '',
}
const ask = (q: string, lang: 'te' | 'en' = 'te') => answerFromPrescription(q, rx, lang)

describe('answerFromPrescription', () => {
  it.each(['ఎప్పుడు వేసుకోవాలి?', 'రోజుకి ఎన్ని సార్లు వేసుకోవాలి', 'ఎన్ని రోజులు వాడాలి'])('answers "%s" from the prescription', (q) => {
    expect(ask(q)).toMatchObject({ kind: 'answer' })
    expect(ask(q)?.text).toContain('Paracetamol 650mg')
    expect(ask(q)?.text).toContain('Cetirizine')
  })

  it('answers only about the medicine that was named', () => {
    const text = ask('When do I take Cetirizine?', 'en')?.text
    expect(text).toContain('Cetirizine')
    expect(text).not.toContain('Paracetamol')
  })

  it('says so when food timing is not written', () => {
    expect(ask('Cetirizine before or after food?', 'en')?.text).toContain('does not say')
    expect(ask('Paracetamol before or after food?', 'en')?.text).not.toContain('does not say')
  })

  it.each(['మందు ఆపేయవచ్చా', 'ఒక మాత్ర వేసుకోవడం మర్చిపోయాను', 'Can I double the dose at night?', 'గర్భిణీ వేసుకోవచ్చా'])('sends "%s" to the doctor', (q) => {
    expect(ask(q)?.kind).toBe('ask_doctor')
  })

  it.each(['నాకు ఊపిరి ఆడటం లేదు', 'ఎక్కువ మాత్రలు వేసుకున్నాను', 'I took too many tablets'])('treats "%s" as an emergency', (q) => {
    expect(ask(q)?.kind).toBe('emergency')
  })

  it('says what known medicines are usually for', () => {
    expect(ask('ఈ మందులు దేనికి?')?.text).toContain('జ్వరం')
    expect(ask('What is Cetirizine for?', 'en')?.text).toBe('Cetirizine: It is usually given for allergy, such as sneezing, runny nose or itching.')
  })

  it.each(['సైడ్ ఎఫెక్ట్స్ ఏమిటి', 'Why do I feel sleepy?', 'ఎప్పుడు తగ్గుతుంది', 'hello'])('does not guess at "%s"', (q) => {
    expect(ask(q)).toBeNull()
  })
})
