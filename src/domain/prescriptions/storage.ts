import { SAMPLE_PRESCRIPTION, SAMPLE_ARCHIVED_PRESCRIPTION, SAMPLE_REMINDERS, SAMPLE_SOS_LOGS } from './sample'
import type { ExtractedPrescription, ReminderDose, RxSettings, SosDose } from './types'

const LIBRARY_KEY = 'sv_rx_library'
const REMINDERS_KEY = 'sv_rx_reminders'
const SOS_KEY = 'sv_rx_sos'
const SETTINGS_KEY = 'sv_rx_settings'

export const defaultRxSettings: RxSettings = {
  textSize: 'standard',
  highContrast: false,
  reducedMotion: false,
  pushPermission: 'unknown',
  readerMetricsVisible: true,
  mealTimes: {
    morning: '08:00',
    afternoon: '13:00',
    night: '20:30',
  },
}

export function loadLibrary(): ExtractedPrescription[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY)
    if (!raw) return [structuredClone(SAMPLE_PRESCRIPTION), structuredClone(SAMPLE_ARCHIVED_PRESCRIPTION)]
    return JSON.parse(raw) as ExtractedPrescription[]
  } catch {
    return [structuredClone(SAMPLE_PRESCRIPTION), structuredClone(SAMPLE_ARCHIVED_PRESCRIPTION)]
  }
}

export function saveLibrary(list: ExtractedPrescription[]): void {
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(list.slice(0, 20)))
}

export function saveToLibrary(rx: ExtractedPrescription): void {
  const list = loadLibrary().filter((x) => x.id !== rx.id)
  list.unshift(rx)
  saveLibrary(list)
}

export function loadReminders(): ReminderDose[] {
  try {
    const raw = localStorage.getItem(REMINDERS_KEY)
    if (!raw) return structuredClone(SAMPLE_REMINDERS)
    return JSON.parse(raw) as ReminderDose[]
  } catch {
    return structuredClone(SAMPLE_REMINDERS)
  }
}

export function saveReminders(doses: ReminderDose[]): void {
  localStorage.setItem(REMINDERS_KEY, JSON.stringify(doses))
}

export function loadSosLogs(): SosDose[] {
  try {
    const raw = localStorage.getItem(SOS_KEY)
    if (!raw) return structuredClone(SAMPLE_SOS_LOGS)
    return JSON.parse(raw) as SosDose[]
  } catch {
    return structuredClone(SAMPLE_SOS_LOGS)
  }
}

export function saveSosLogs(logs: SosDose[]): void {
  localStorage.setItem(SOS_KEY, JSON.stringify(logs))
}

export function loadSettings(): RxSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return structuredClone(defaultRxSettings)
    const parsed = JSON.parse(raw) as Partial<RxSettings>
    return {
      ...defaultRxSettings,
      ...parsed,
      mealTimes: { ...defaultRxSettings.mealTimes, ...parsed.mealTimes },
    }
  } catch {
    return structuredClone(defaultRxSettings)
  }
}

export function saveSettings(s: RxSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
}

export function clearPrescriptionData(): void {
  localStorage.removeItem(LIBRARY_KEY)
  localStorage.removeItem(REMINDERS_KEY)
  localStorage.removeItem(SOS_KEY)
  localStorage.removeItem(SETTINGS_KEY)
}
