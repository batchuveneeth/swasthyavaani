import { describe, expect, it } from 'vitest'
import { parseFrequency } from './frequency'
import { buildLocalReminderGroups, DEFAULT_CLIENT_SETTINGS } from './schedulerClient'

const slots = (raw: string) => {
  const s = parseFrequency(raw)
  return [s.morning, s.afternoon, s.night, s.bedtime]
}

describe('parseFrequency (same results as the backend parser)', () => {
  it.each([
    ['1-0-1', [1, 0, 1, 0]],
    ['0-0-1', [0, 0, 1, 0]],
    ['0-1-0', [0, 1, 0, 0]],
    ['1/2-0-1/2', [0.5, 0, 0.5, 0]],
    ['1-1-1-1', [1, 1, 1, 1]],
    ['OD', [1, 0, 0, 0]],
    ['BD', [1, 0, 1, 0]],
    ['TDS', [1, 1, 1, 0]],
    ['HS', [0, 0, 1, 0]],
    ['Q8H', [1, 1, 1, 0]],
    ['రాత్రి', [0, 0, 1, 0]],
  ])('%s', (raw, expected) => expect(slots(raw)).toEqual(expected))

  it('never guesses a time it cannot read', () => {
    for (const raw of ['', 'UNREADABLE', 'xyz', '0-0-0', '9-9-9']) expect(parseFrequency(raw).kind).toBe('unparsed')
    expect(parseFrequency('SOS').is_sos).toBe(true)
  })

  it('sets no reminder for an unreadable time', () => {
    const med = { id: 'm', name: 'X', strength: '', form: 'Tab', dose: '', frequency: 'xyz', parsed_schedule: parseFrequency('xyz'), food_timing: 'any', duration_days: 2, instructions: '' }
    const rx = { prescription_id: 'r', doctor: '', clinic: '', date: '', patient_name: null, patient_age: null, diagnosis: null, readers_used: { primary: '', secondary: null, fallback_triggered: false }, medicines: [med], confirmed_at: '' }
    expect(buildLocalReminderGroups(rx, DEFAULT_CLIENT_SETTINGS.meal_times).groups).toEqual([])
  })
})
