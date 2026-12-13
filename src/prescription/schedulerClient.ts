import type { ConfirmedMedicine, ConfirmedPrescription } from './types'

export const RX_STORAGE_KEY = 'swasthyavaani.rx_library.v1'
export const RX_SETTINGS_KEY = 'swasthyavaani.rx_settings.v1'

export interface MealTimes {
  morning: string
  afternoon: string
  night: string
  before_offset_min: number
  after_offset_min: number
}

export interface ClientSettings {
  voice_speed: number
  text_size: 'normal' | 'large' | 'xlarge'
  high_contrast: boolean
  reduced_motion: boolean
  meal_times: MealTimes
  reader_mode: 'auto' | 'local_only' | 'gemini' | 'ollama' | 'paddle' | 'tesseract'
  missed_window_minutes: number
  refill_lead_days: number
}

export const DEFAULT_CLIENT_SETTINGS: ClientSettings = {
  voice_speed: 0.9,
  text_size: 'normal',
  high_contrast: false,
  reduced_motion: false,
  meal_times: {
    morning: '08:00',
    afternoon: '13:00',
    night: '20:00',
    before_offset_min: -30,
    after_offset_min: 30,
  },
  reader_mode: 'auto',
  missed_window_minutes: 120,
  refill_lead_days: 3,
}

export type ReminderStatus = 'pending' | 'snoozed' | 'taken' | 'skipped' | 'missed'

export interface LocalReminderGroup {
  group_key: string
  day_index: number
  local_time_hhmm: string
  status: ReminderStatus
  response_source?: 'voice' | 'text' | 'tap'
  medicines: Array<{
    medicine_id: string
    name: string
    strength: string
    dose: string
    food_timing: string
  }>
}

function addMinutesToHHMM(hhmm: string, deltaMin: number): string {
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr ?? 8)
  const m = Number(mStr ?? 0)
  const total = ((h * 60 + m + deltaMin) % 1440 + 1440) % 1440
  const nh = Math.floor(total / 60)
  const nm = total % 60
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`
}

export function buildLocalReminderGroups(
  rx: ConfirmedPrescription,
  mealTimes: MealTimes,
): { groups: LocalReminderGroup[]; sos: ConfirmedMedicine[] } {
  const map = new Map<string, LocalReminderGroup>()
  const sos: ConfirmedMedicine[] = []

  for (const med of rx.medicines) {
    const s = med.parsed_schedule
    if (s.is_sos || s.kind === 'sos') {
      sos.push(med)
      continue
    }
    const totalDays =
      typeof med.duration_days === 'number'
        ? Math.min(30, Math.max(1, med.duration_days))
        : med.duration_days === 'ongoing'
          ? 30
          : 5
    const offset =
      med.food_timing === 'before_food'
        ? mealTimes.before_offset_min
        : med.food_timing === 'after_food'
          ? mealTimes.after_offset_min
          : 0

    const slots: string[] = []
    if (s.morning > 0 || s.kind === 'tapering') slots.push(addMinutesToHHMM(mealTimes.morning, offset))
    if (s.afternoon > 0) slots.push(addMinutesToHHMM(mealTimes.afternoon, offset))
    if (s.night > 0) slots.push(addMinutesToHHMM(mealTimes.night, offset))
    if (s.bedtime > 0) slots.push('22:00')
    // No readable time: no reminder, rather than a guessed one. The read-aloud says it could not be read.

    for (let day = 0; day < totalDays; day++) {
      if (s.alternate_days && day % 2 === 1) continue
      if (s.weekly && day % 7 !== 0) continue
      for (const hhmm of slots) {
        const key = `day${String(day + 1).padStart(2, '0')}T${hhmm}`
        const existing = map.get(key) ?? {
          group_key: key,
          day_index: day,
          local_time_hhmm: hhmm,
          status: 'pending' as ReminderStatus,
          medicines: [],
        }
        existing.medicines.push({
          medicine_id: med.id,
          name: med.name,
          strength: med.strength,
          dose: med.dose,
          food_timing: med.food_timing,
        })
        map.set(key, existing)
      }
    }
  }

  return {
    groups: Array.from(map.values()).sort((a, b) => a.group_key.localeCompare(b.group_key)),
    sos,
  }
}

export function applyDemoTimeSkip(groups: LocalReminderGroup[], skipHours: number): LocalReminderGroup[] {
  const skipDays = Math.floor(skipHours / 24)
  return groups.map((g) => {
    if (g.day_index < skipDays && (g.status === 'pending' || g.status === 'snoozed')) {
      return { ...g, status: 'missed' }
    }
    return g
  })
}

export function computeLocalSummary(groups: LocalReminderGroup[], rx: ConfirmedPrescription, skipHours: number, refillLeadDays = 3) {
  const total = groups.length
  const taken = groups.filter((g) => g.status === 'taken').length
  const skipped = groups.filter((g) => g.status === 'skipped').length
  const missed = groups.filter((g) => g.status === 'missed').length
  const pending = groups.filter((g) => g.status === 'pending' || g.status === 'snoozed').length
  const courseComplete = total > 0 && pending === 0

  const skipDays = Math.floor(skipHours / 24)
  const refillPrompts = rx.medicines
    .filter((m) => m.duration_days === 'ongoing')
    .map((m) => ({ medicine_id: m.id, medicine_name: m.name, days_remaining: Math.max(0, 30 - skipDays) }))
    .filter((p) => p.days_remaining <= refillLeadDays)

  const answered = taken + skipped + missed
  return {
    total,
    taken,
    skipped,
    missed,
    pending,
    adherence_pct: answered > 0 ? Math.round((taken / answered) * 100) : 100,
    course_complete: courseComplete,
    refill_prompts: refillPrompts,
  }
}

export function interpretReminderAnswer(raw: string): 'taken' | 'snooze' | 'skip' | null {
  const s = raw.trim().toLowerCase()
  if (!s) return null
  // "Not yet" and "not taken" come first: a dose must never be recorded as taken by mistake
  if (/(later|snooze|not yet|15|ఇంకా|తర్వాత|తరువాత|కొంచెం సేపు)/.test(s)) return 'snooze'
  if (/(\bskip|\bno\b|\bnot\b|n't\b|వద్దు|లేదు|లేను|ఆపు)/.test(s)) return 'skip'
  if (/(\btaken\b|\btook\b|\byes\b|\bdone\b|వేసుకున్నా|అవును|తీసుకున్నా|సరే)/.test(s)) return 'taken'
  return null
}

/** What was answered for one prescription, kept on this device so the same dose is never asked about twice. */
export interface ReminderLog {
  /** When reminders began: earlier doses are not asked about. */
  start: string
  status: Record<string, ReminderStatus>
}

const LOG_KEY = 'swasthyavaani.reminder_log.v1.'

export function loadReminderLog(rx: ConfirmedPrescription): ReminderLog {
  try {
    const raw = localStorage.getItem(LOG_KEY + rx.prescription_id)
    if (raw) return JSON.parse(raw) as ReminderLog
  } catch {
    // unreadable storage: start fresh
  }
  return { start: new Date().toISOString(), status: {} }
}

export function saveReminderLog(rx: ConfirmedPrescription, log: ReminderLog): void {
  try {
    localStorage.setItem(LOG_KEY + rx.prescription_id, JSON.stringify(log))
  } catch {
    // ignore quota errors
  }
}

/** The clock time (ms) a dose is due, counting days from when reminders began. */
export function doseDueAt(g: LocalReminderGroup, start: string): number {
  const d = new Date(start)
  const [h, m] = g.local_time_hhmm.split(':').map(Number)
  d.setDate(d.getDate() + g.day_index)
  d.setHours(h ?? 8, m ?? 0, 0, 0)
  return d.getTime()
}

export function loadLocalRxLibrary(): ConfirmedPrescription[] {
  try {
    const raw = localStorage.getItem(RX_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as ConfirmedPrescription[]) : []
  } catch {
    return []
  }
}

export function saveLocalRxLibrary(items: ConfirmedPrescription[]): void {
  try {
    localStorage.setItem(RX_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // ignore quota errors
  }
}

export function loadClientSettings(): ClientSettings {
  try {
    const raw = localStorage.getItem(RX_SETTINGS_KEY)
    return raw ? { ...DEFAULT_CLIENT_SETTINGS, ...(JSON.parse(raw) as Partial<ClientSettings>) } : DEFAULT_CLIENT_SETTINGS
  } catch {
    return DEFAULT_CLIENT_SETTINGS
  }
}

export function saveClientSettings(s: ClientSettings): void {
  try {
    localStorage.setItem(RX_SETTINGS_KEY, JSON.stringify(s))
  } catch {
    // ignore
  }
}

const CONSENT_KEY = 'swasthyavaani.rx_consent.v2'

/** The user agreed to keep prescription photos and medicine details in the app. */
export function loadStoreConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) !== null
  } catch {
    return false
  }
}

export function saveStoreConsent(given: boolean): void {
  try {
    if (given) localStorage.setItem(CONSENT_KEY, new Date().toISOString())
    else localStorage.removeItem(CONSENT_KEY)
  } catch {
    // private mode: asked again next time
  }
}

export function deleteReminderLog(rxId: string): void {
  try {
    localStorage.removeItem(LOG_KEY + rxId)
  } catch {
    // nothing stored
  }
}
