import type { Lang } from '../types'

export type ReaderMode = 'local' | 'cloud'

export type FieldFlag = 'ok' | 'uncertain' | 'unreadable'

export interface LocalizedLine {
  te: string
  en: string
}

export interface MedicineLine {
  id: string
  name: string
  strength: string
  frequency: string
  timing: LocalizedLine
  duration: string
  explanation: LocalizedLine
  flags: { name: FieldFlag; strength: FieldFlag; frequency: FieldFlag; duration?: FieldFlag }
  readerSuggestion?: string
  suggestions?: string[]
  readerComparison?: {
    local: string
    cloud: string
    reason: LocalizedLine
  }
  unusualWarning?: LocalizedLine
  resolved?: boolean
}

export interface ExtractedPrescription {
  id: string
  doctor: string
  clinic: string
  date: string
  medicines: MedicineLine[]
  readerLabel: LocalizedLine
  archived?: boolean
  imageDataUrl?: string | null
  simulated: true
}

export interface PrescriptionPage {
  id: string
  label: LocalizedLine
  qualityScore: number
  qualityNote: LocalizedLine
  warnings?: LocalizedLine[]
  previewUrl?: string | null
}

export interface QAMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  lang: Lang
  uncertain?: boolean
  ambiguousMedicines?: string[]
  refusal?: boolean
}

export interface ReminderDose {
  id: string
  medicineId: string
  medicineName: string
  time: string
  status: 'pending' | 'taken' | 'missed' | 'skipped' | 'upcoming'
  mealTag: LocalizedLine
  note?: LocalizedLine
}

export interface SosDose {
  id: string
  medicineName: string
  when: string
  reason: string
}

export interface MealTimes {
  morning: string
  afternoon: string
  night: string
}

export interface RxSettings {
  textSize: 'standard' | 'large' | 'xlarge'
  highContrast: boolean
  reducedMotion: boolean
  pushPermission: 'unknown' | 'granted' | 'denied'
  readerMetricsVisible: boolean
  mealTimes: MealTimes
}
