import type { ParsedSchedule } from './types'

/**
 * When to take a medicine, from the frequency written on the prescription. Same rules as the
 * backend's `parse_frequency` (server/app/parser/rules.py), for text the user corrects on screen.
 * Anything not recognised is "unparsed": the app says it could not read it and sets no reminder.
 */
export function parseFrequency(raw: string): ParsedSchedule {
  const text = raw.trim().toLowerCase()
  const schedule = (p: Partial<ParsedSchedule>): ParsedSchedule => ({
    kind: 'fixed_slots',
    morning: 0,
    afternoon: 0,
    night: 0,
    bedtime: 0,
    interval_hours: null,
    times_per_day: 0,
    is_sos: false,
    alternate_days: false,
    weekly: false,
    ...p,
  })
  const unparsed = schedule({ kind: 'unparsed' })
  if (!text || text === 'unreadable') return unparsed

  if (/\b(sos|prn|as needed|if needed|when required)\b|అవసరమైతే/.test(text)) return schedule({ kind: 'sos', is_sos: true })
  if (/\b(alt(ernate)? days?|every other day|eod)\b|రోజు విడిచి రోజు/.test(text))
    return schedule({ kind: 'alternate_days', morning: 1, times_per_day: 0.5, alternate_days: true })
  if (/\b(weekly|once a week|every week)\b|వారానికి ఒకసారి/.test(text))
    return schedule({ kind: 'weekly', morning: 1, times_per_day: 1 / 7, weekly: true })

  const qty = (s: string) => (s === '1/2' || s === '½' ? 0.5 : s === '1/4' || s === '¼' ? 0.25 : Number(s))
  const parts = text.split(/\s*[-–]\s*/).map(qty)
  if ((parts.length === 3 || parts.length === 4) && parts.every((n) => n >= 0 && n <= 4) && parts.some((n) => n > 0)) {
    const [morning = 0, afternoon = 0, night = 0, bedtime = 0] = parts
    return schedule({ morning, afternoon, night, bedtime, times_per_day: parts.filter((n) => n > 0).length })
  }

  const every = /\bq(\d{1,2})h\b|every (\d{1,2}) hours?/.exec(text)
  if (every) {
    const hours = Number(every[1] ?? every[2])
    if (![4, 6, 8, 12, 24].includes(hours)) return unparsed
    return schedule({
      kind: 'interval',
      morning: 1,
      afternoon: hours <= 8 ? 1 : 0,
      night: hours <= 12 ? 1 : 0,
      interval_hours: hours,
      times_per_day: 24 / hours,
    })
  }

  if (/\b(qid|(4|four) times( a)? day)\b/.test(text)) return schedule({ morning: 1, afternoon: 1, night: 1, bedtime: 1, times_per_day: 4 })
  if (/\b(tds|tid|thrice daily|(3|three) times( a)? day)\b/.test(text)) return schedule({ morning: 1, afternoon: 1, night: 1, times_per_day: 3 })
  if (/\b(bd|bid|twice daily|(2|two) times( a)? day)\b/.test(text)) return schedule({ morning: 1, night: 1, times_per_day: 2 })
  if (/\b(hs|qhs|bedtime)\b/.test(text)) return schedule({ night: 1, times_per_day: 1 })
  if (/\b(od|once daily|once a day|daily)\b|రోజుకు ఒకసారి/.test(text)) return schedule({ morning: 1, times_per_day: 1 })

  const morning = /morning|breakfast|ఉదయం/.test(text) ? 1 : 0
  const afternoon = /afternoon|lunch|noon|మధ్యాహ్నం/.test(text) ? 1 : 0
  const night = /night|evening|dinner|రాత్రి/.test(text) ? 1 : 0
  if (morning + afternoon + night > 0) return schedule({ morning, afternoon, night, times_per_day: morning + afternoon + night })
  return unparsed
}
