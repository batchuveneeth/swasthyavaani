export type FieldStatus = 'agreed' | 'flagged' | 'confirmed' | 'marked_unreadable'
export type FlagReason = 'disagreement' | 'unreadable' | 'unknown_medicine' | 'plausibility' | 'single_reader'
export type RetakeReason = 'too_dark' | 'blurry' | 'glare' | 'cropped'

export interface FieldValue<T> {
  value: T
  primary_value: T | null
  secondary_value: T | null
  status: FieldStatus
  flag_reasons: FlagReason[]
}

export interface ParsedSchedule {
  kind: string
  morning: number
  afternoon: number
  night: number
  bedtime: number
  interval_hours: number | null
  times_per_day: number
  is_sos: boolean
  alternate_days: boolean
  weekly: boolean
  taper_steps?: Array<{ dose: string; days: number }>
  normalized_label?: string
}

export interface DuplicateNotice {
  prescription_id: string
  medicine_name: string
}

export interface ExtractedMedicine {
  id: string
  name: FieldValue<string>
  strength: FieldValue<string>
  form: FieldValue<string>
  dose: FieldValue<string>
  frequency: FieldValue<string>
  parsed_schedule: ParsedSchedule
  food_timing: FieldValue<string>
  duration_days: FieldValue<number | string>
  instructions: FieldValue<string>
  page_index: number
  source_line_index: number | null
  bbox: [number, number, number, number] | null
  suggestions: string[]
  plausibility_flags: string[]
  duplicate_notice: DuplicateNotice | null
}

export interface PageQuality {
  page_index: number
  quality_score: number
  retake_reasons: RetakeReason[]
  width: number
  height: number
  deskew_angle?: number
  preview_data_url?: string
}

export interface PreprocessResponse {
  page_count: number
  pages: PageQuality[]
}

export interface ExtractionHeader {
  doctor: FieldValue<string>
  clinic: FieldValue<string>
  date: FieldValue<string>
  patient_name: FieldValue<string | null>
  patient_age: FieldValue<string | null>
  diagnosis: FieldValue<string | null>
}

export interface ExtractionResult {
  prescription_id: string
  readers_used: {
    primary: string
    secondary: string | null
    fallback_triggered: boolean
  }
  pages: PageQuality[]
  header: ExtractionHeader
  medicines: ExtractedMedicine[]
  is_demo?: boolean
  demo_page_urls?: string[]
}

export interface ConfirmedMedicine {
  id: string
  name: string
  strength: string
  form: string
  dose: string
  frequency: string
  parsed_schedule: ParsedSchedule
  food_timing: string
  duration_days: number | string
  instructions: string
}

export interface ConfirmedPrescription {
  prescription_id: string
  doctor: string
  clinic: string
  date: string
  patient_name: string | null
  patient_age: string | null
  diagnosis: string | null
  readers_used: ExtractionResult['readers_used']
  medicines: ConfirmedMedicine[]
  confirmed_at: string
  is_demo?: boolean
}
