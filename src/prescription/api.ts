import type { Lang } from '../domain/types'
import type { ConfirmedPrescription, ExtractionResult, PreprocessResponse } from './types'

export class ApiError extends Error {
  readonly code: string
  readonly messageTe: string

  constructor(messageEn: string, messageTe: string, code = 'api_error') {
    super(messageEn)
    this.code = code
    this.messageTe = messageTe
  }

  forLang(lang: Lang): string {
    return lang === 'te' ? this.messageTe : this.message
  }
}

async function parseError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      detail?: string | { code?: string; message_en?: string; message_te?: string }
    }
    if (body.detail && typeof body.detail === 'object') {
      return new ApiError(
        body.detail.message_en ?? `Request failed (${res.status})`,
        body.detail.message_te ?? `అభ్యర్థన విఫలమైంది (${res.status})`,
        body.detail.code ?? 'api_error',
      )
    }
    if (typeof body.detail === 'string') {
      return new ApiError(body.detail, body.detail)
    }
  } catch {
    // Non-JSON error response
  }
  return new ApiError(`Server error (${res.status})`, `సర్వర్ సమస్య (${res.status})`)
}

export async function preprocessFiles(files: File[]): Promise<PreprocessResponse> {
  const form = new FormData()
  for (const f of files) form.append('files', f)
  const res = await fetch('/api/prescriptions/preprocess', { method: 'POST', body: form })
  if (!res.ok) throw await parseError(res)
  return (await res.json()) as PreprocessResponse
}

export async function extractPrescriptionFiles(
  files: File[],
  consentCloud: boolean,
  readerMode: string,
): Promise<ExtractionResult> {
  const form = new FormData()
  for (const f of files) form.append('files', f)
  form.append('consent_store', 'true') // the capture screen asks before any photo is taken
  form.append('consent_cloud', consentCloud ? 'true' : 'false')
  form.append('reader_mode', readerMode)
  const res = await fetch('/api/prescriptions/extract', { method: 'POST', body: form })
  if (!res.ok) throw await parseError(res)
  return (await res.json()) as ExtractionResult
}

export async function confirmPrescriptionRemote(rx: ExtractionResult): Promise<void> {
  const res = await fetch(`/api/prescriptions/${encodeURIComponent(rx.prescription_id)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      doctor: { value: rx.header.doctor.value, status: rx.header.doctor.status },
      clinic: { value: rx.header.clinic.value, status: rx.header.clinic.status },
      date: { value: rx.header.date.value, status: rx.header.date.status },
      patient_name: { value: rx.header.patient_name.value, status: rx.header.patient_name.status },
      patient_age: { value: rx.header.patient_age.value, status: rx.header.patient_age.status },
      diagnosis: { value: rx.header.diagnosis.value, status: rx.header.diagnosis.status },
      medicines: rx.medicines.map((m) => ({
        id: m.id,
        name: { value: m.name.value, status: m.name.status },
        strength: { value: m.strength.value, status: m.strength.status },
        form: { value: m.form.value, status: m.form.status },
        dose: { value: m.dose.value, status: m.dose.status },
        frequency: { value: m.frequency.value, status: m.frequency.status },
        food_timing: { value: m.food_timing.value, status: m.food_timing.status },
        duration_days: { value: m.duration_days.value, status: m.duration_days.status },
        instructions: { value: m.instructions.value, status: m.instructions.status },
      })),
    }),
  })
  if (!res.ok) throw await parseError(res)
}

export function decryptedPageUrl(rxId: string, pageIndex: number): string {
  return `/api/prescriptions/${encodeURIComponent(rxId)}/pages/${pageIndex}`
}

/** Deletes the photo, medicines and reminders on the server. Already gone counts as done. */
export async function deletePrescriptionRemote(rxId: string): Promise<void> {
  const res = await fetch(`/api/prescriptions/${encodeURIComponent(rxId)}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw await parseError(res)
}

export interface RemoteAnswer {
  kind: 'answer' | 'ask_doctor' | 'emergency'
  answer: string
}

/** Sends the question and the medicine details only (no names, no photo). Null when no answer came. */
export async function askPrescriptionRemote(question: string, rx: ConfirmedPrescription, lang: Lang): Promise<RemoteAnswer | null> {
  try {
    const res = await fetch('/api/prescriptions/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        question: question.slice(0, 400),
        lang,
        consent_cloud: true,
        medicines: rx.medicines.map((m) => ({
          name: m.name,
          strength: m.strength,
          form: m.form,
          dose: m.dose,
          frequency: m.frequency,
          food_timing: m.food_timing,
          duration_days: String(m.duration_days),
        })),
      }),
    })
    if (!res.ok) return null
    const body = (await res.json()) as RemoteAnswer
    return ['answer', 'ask_doctor', 'emergency'].includes(body.kind) ? body : null
  } catch {
    return null
  }
}
