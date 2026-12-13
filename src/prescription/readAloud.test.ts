import { describe, expect, it } from 'vitest'
import { medicineReadAloudSentence, prescriptionReadAloudLines } from './readAloud'
import type { ConfirmedMedicine, ConfirmedPrescription } from './types'

const paracetamol: ConfirmedMedicine = {
  id: 'm1',
  name: 'Paracetamol',
  strength: '650mg',
  form: 'Tab',
  dose: '1 tablet',
  frequency: '1-0-1',
  parsed_schedule: {
    kind: 'fixed_slots',
    morning: 1,
    afternoon: 0,
    night: 1,
    bedtime: 0,
    interval_hours: null,
    times_per_day: 2,
    is_sos: false,
    alternate_days: false,
    weekly: false,
  },
  food_timing: 'after_food',
  duration_days: 3,
  instructions: '',
}

describe('prescription readAloud templates', () => {
  it('formats a medicine in simple English and Telugu', () => {
    expect(medicineReadAloudSentence(paracetamol, 'en')).toBe(
      'Take 1 tablet of Paracetamol 650mg in the morning and night after food for 3 days.',
    )
    const te = medicineReadAloudSentence(paracetamol, 'te')
    expect(te).toContain('Paracetamol 650mg')
    expect(te).toContain('ఉదయం, రాత్రి')
    expect(te).toContain('భోజనం తర్వాత')
    expect(te).toContain('3 రోజులు')
  })

  it('never guesses when name or fields are UNREADABLE', () => {
    const unreadableName: ConfirmedMedicine = { ...paracetamol, name: 'UNREADABLE' }
    expect(medicineReadAloudSentence(unreadableName, 'en')).toContain('ask your doctor or pharmacist')
    expect(medicineReadAloudSentence(unreadableName, 'te')).toContain('డాక్టర్ లేదా ఫార్మసిస్ట్')

    const sosMed: ConfirmedMedicine = {
      ...paracetamol,
      frequency: 'SOS',
      food_timing: 'any',
      duration_days: 'till_finished',
      parsed_schedule: { ...paracetamol.parsed_schedule, kind: 'sos', is_sos: true, morning: 0, night: 0, times_per_day: 0 },
    }
    expect(medicineReadAloudSentence(sosMed, 'en')).toContain('only when needed')
    expect(medicineReadAloudSentence(sosMed, 'en')).toContain('until finished')
  })

  it('builds whole-prescription lines including safety disclaimer', () => {
    const rx: ConfirmedPrescription = {
      prescription_id: 'rx_1',
      doctor: 'Dr. K. Ramesh',
      clinic: 'Sri Sai Clinic',
      date: '2026-12-10',
      patient_name: 'Sita',
      patient_age: '34 yrs',
      diagnosis: null,
      readers_used: { primary: 'demo', secondary: null, fallback_triggered: false },
      medicines: [paracetamol],
      confirmed_at: '2026-12-10T10:00:00.000Z',
    }
    const teLines = prescriptionReadAloudLines(rx, 'te')
    expect(teLines).toHaveLength(5) // doctor, medicine, what it is for, summary, disclaimer
    expect(teLines[2]).toContain('జ్వరం')
    expect(teLines[4]).toContain('ఇది రోగ నిర్ధారణ కాదు')
  })
})
