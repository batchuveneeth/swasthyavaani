import { describe, expect, it } from 'vitest'
import { applyDemoTimeSkip, buildLocalReminderGroups, computeLocalSummary, interpretReminderAnswer } from './schedulerClient'
import type { ConfirmedPrescription } from './types'

const sampleRx: ConfirmedPrescription = {
  prescription_id: 'rx_s1',
  doctor: 'Dr. K. Ramesh',
  clinic: 'Sri Sai',
  date: '2026-12-10',
  patient_name: 'Sita',
  patient_age: '34',
  diagnosis: null,
  readers_used: { primary: 'demo', secondary: null, fallback_triggered: false },
  confirmed_at: '2026-12-10T08:00:00Z',
  medicines: [
    {
      id: 'm1',
      name: 'Paracetamol',
      strength: '650mg',
      form: 'Tab',
      dose: '1 tablet',
      frequency: '1-0-1',
      parsed_schedule: { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 1, bedtime: 0, interval_hours: null, times_per_day: 2, is_sos: false, alternate_days: false, weekly: false },
      food_timing: 'after_food',
      duration_days: 2,
      instructions: '',
    },
    {
      id: 'm2',
      name: 'Pantoprazole',
      strength: '40mg',
      form: 'Tab',
      dose: '1 tablet',
      frequency: 'OD',
      parsed_schedule: { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 0, bedtime: 0, interval_hours: null, times_per_day: 1, is_sos: false, alternate_days: false, weekly: false },
      food_timing: 'after_food',
      duration_days: 2,
      instructions: '',
    },
  ],
}

describe('schedulerClient', () => {
  it('groups same-time medicines into single reminder groups and completes course on time-skip', () => {
    const { groups } = buildLocalReminderGroups(sampleRx, {
      morning: '08:00',
      afternoon: '13:00',
      night: '20:00',
      before_offset_min: -30,
      after_offset_min: 30,
    })
    // 2 days * (08:30 grouped + 20:30 night) = 4 groups
    expect(groups).toHaveLength(4)
    expect(groups[0]?.local_time_hhmm).toBe('08:30')
    expect(groups[0]?.medicines).toHaveLength(2)

    const skipped = applyDemoTimeSkip(groups, 72)
    const summary = computeLocalSummary(skipped, sampleRx, 72)
    expect(summary.course_complete).toBe(true)
    expect(summary.missed).toBe(4)
  })

  it('interprets voice/text reminder answers in Telugu and English', () => {
    expect(interpretReminderAnswer('వేసుకున్నాను')).toBe('taken')
    expect(interpretReminderAnswer('yes')).toBe('taken')
    expect(interpretReminderAnswer('తర్వాత')).toBe('snooze')
    expect(interpretReminderAnswer('Remind in 15 min')).toBe('snooze')
    expect(interpretReminderAnswer('వద్దు')).toBe('skip')
  })
})
