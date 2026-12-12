import { useEffect, useMemo, useRef, useState } from 'react'
import { Ban, Check, FilePlus2, Mic, RotateCcw, Send, TriangleAlert, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { ApiError, confirmPrescriptionRemote, decryptedPageUrl } from '../prescription/api'
import type {
  ConfirmedMedicine,
  ConfirmedPrescription,
  ExtractedMedicine,
  ExtractionResult,
  FieldValue,
} from '../prescription/types'

const UNREADABLE = 'UNREADABLE'

type EditableMedKey = 'name' | 'strength' | 'form' | 'dose' | 'frequency' | 'food_timing' | 'duration_days' | 'instructions'
type EditableHeaderKey = 'doctor' | 'clinic' | 'date' | 'patient_name' | 'patient_age' | 'diagnosis'

function countFlagged(rx: ExtractionResult): number {
  let count = 0
  const hdrs: FieldValue<unknown>[] = [
    rx.header.doctor,
    rx.header.clinic,
    rx.header.date,
    rx.header.patient_name,
    rx.header.patient_age,
    rx.header.diagnosis,
  ]
  for (const h of hdrs) if (h.status === 'flagged') count++
  for (const m of rx.medicines) {
    for (const f of [m.name, m.strength, m.form, m.dose, m.frequency, m.food_timing, m.duration_days, m.instructions]) {
      if (f.status === 'flagged') count++
    }
  }
  return count
}

function CroppedLinePreview({ imageUrl, bbox }: { imageUrl: string; bbox: [number, number, number, number] | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !bbox || !imageUrl) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const [x1, y1, x2, y2] = bbox
      const sx = Math.max(0, Math.floor(x1 * img.naturalWidth))
      const sy = Math.max(0, Math.floor(y1 * img.naturalHeight))
      const sw = Math.max(20, Math.floor((x2 - x1) * img.naturalWidth))
      const sh = Math.max(20, Math.floor((y2 - y1) * img.naturalHeight))
      canvas.width = 480
      canvas.height = Math.max(56, Math.round((sh / sw) * 480))
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
    }
    img.src = imageUrl
  }, [imageUrl, bbox])

  if (!bbox) return null
  return <canvas ref={canvasRef} className="crop-canvas" aria-label="Cropped medicine line" data-testid="rx-cropped-line" />
}

export function ReviewScreen({
  lang,
  canReadAloud,
  voiceAvailable,
  onReadAloud,
  onListenOnce,
  extraction,
  onRetake,
  onAddPage,
  onConfirmed,
}: {
  lang: Lang
  canReadAloud: boolean
  voiceAvailable: boolean
  onReadAloud: (text: string) => void
  onListenOnce?: () => Promise<string | null>
  extraction: ExtractionResult
  onRetake: () => void
  onAddPage: () => void
  onConfirmed: (confirmed: ConfirmedPrescription) => void
}) {
  const [draft, setDraft] = useState<ExtractionResult>(extraction)
  const [activeMedIdx, setActiveMedIdx] = useState(0)
  const [commandText, setCommandText] = useState('')
  const [cmdFeedback, setCmdFeedback] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const flaggedRemaining = useMemo(() => countFlagged(draft), [draft])
  const activeMed = draft.medicines[activeMedIdx] ?? draft.medicines[0]
  const activePageIdx = activeMed?.page_index ?? 0
  const pageUrl =
    draft.is_demo && draft.demo_page_urls?.[activePageIdx]
      ? draft.demo_page_urls[activePageIdx]!
      : draft.pages[activePageIdx]?.preview_data_url || decryptedPageUrl(draft.prescription_id, activePageIdx)

  useEffect(() => {
    if (!canReadAloud || flaggedRemaining === 0) return
    const msg =
      lang === 'te'
        ? `దయచేసి ${flaggedRemaining} గుర్తించిన ఫీల్డ్‌లను సరిచూడండి. ${t(lang, 'rxHandwritingWarn')}`
        : `Please verify ${flaggedRemaining} flagged fields. ${t(lang, 'rxHandwritingWarn')}`
    onReadAloud(msg)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const updateHeader = (key: EditableHeaderKey, value: string | null, status: 'confirmed' | 'marked_unreadable') => {
    setDraft((prev) => ({
      ...prev,
      header: {
        ...prev.header,
        [key]: { ...prev.header[key], value, status },
      },
    }))
  }

  const updateMedField = (
    medIdx: number,
    key: EditableMedKey,
    value: string | number,
    status: 'confirmed' | 'marked_unreadable',
  ) => {
    setDraft((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m, i) =>
        i === medIdx ? { ...m, [key]: { ...m[key], value, status } } : m,
      ),
    }))
  }

  const confirmHeaderAll = () => {
    const fix = <T,>(f: FieldValue<T>): FieldValue<T> =>
      f.status === 'flagged' ? { ...f, status: 'confirmed' } : f
    setDraft((prev) => ({
      ...prev,
      header: {
        doctor: fix(prev.header.doctor),
        clinic: fix(prev.header.clinic),
        date: fix(prev.header.date),
        patient_name: fix(prev.header.patient_name),
        patient_age: fix(prev.header.patient_age),
        diagnosis: fix(prev.header.diagnosis),
      },
    }))
  }

  const confirmMedAll = (medIdx: number, markUnreadable = false) => {
    const fix = <T,>(f: FieldValue<T>): FieldValue<T> =>
      f.status === 'flagged'
        ? { ...f, value: (markUnreadable ? UNREADABLE : f.value) as T, status: markUnreadable ? 'marked_unreadable' : 'confirmed' }
        : f
    setDraft((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m, i) =>
        i === medIdx
          ? {
              ...m,
              name: fix(m.name),
              strength: fix(m.strength),
              form: fix(m.form),
              dose: fix(m.dose),
              frequency: fix(m.frequency),
              food_timing: fix(m.food_timing),
              duration_days: fix(m.duration_days),
              instructions: fix(m.instructions),
            }
          : m,
      ),
    }))
  }

  const confirmEverythingFlagged = (markUnreadable = false) => {
    confirmHeaderAll()
    for (let i = 0; i < draft.medicines.length; i++) {
      confirmMedAll(i, markUnreadable)
    }
  }

  const addManualMedicine = () => {
    const newMed: ExtractedMedicine = {
      id: `med_manual_${Date.now().toString(36)}`,
      name: { value: '', primary_value: '', secondary_value: null, status: 'flagged', flag_reasons: ['single_reader'] },
      strength: { value: '500mg', primary_value: '500mg', secondary_value: null, status: 'flagged', flag_reasons: ['single_reader'] },
      form: { value: 'Tab', primary_value: 'Tab', secondary_value: null, status: 'confirmed', flag_reasons: [] },
      dose: { value: '1 Tab', primary_value: '1 Tab', secondary_value: null, status: 'confirmed', flag_reasons: [] },
      frequency: { value: '1-0-1', primary_value: '1-0-1', secondary_value: null, status: 'flagged', flag_reasons: ['single_reader'] },
      parsed_schedule: { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 1, bedtime: 0, times_per_day: 2, is_sos: false, alternate_days: false, weekly: false, interval_hours: null },
      food_timing: { value: 'after_food', primary_value: 'after_food', secondary_value: null, status: 'confirmed', flag_reasons: [] },
      duration_days: { value: 3, primary_value: 3, secondary_value: null, status: 'flagged', flag_reasons: ['single_reader'] },
      instructions: { value: '', primary_value: '', secondary_value: null, status: 'confirmed', flag_reasons: [] },
      page_index: 0,
      source_line_index: draft.medicines.length,
      bbox: null,
      suggestions: [],
      plausibility_flags: [],
      duplicate_notice: null,
    }
    setDraft((prev) => ({
      ...prev,
      medicines: [...prev.medicines, newMed],
    }))
    setActiveMedIdx(draft.medicines.length)
  }

  const applyVoiceOrTextCommand = (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    setCmdFeedback(null)
    const lower = trimmed.toLowerCase()
    if (lower === 'confirm all' || trimmed === 'అన్నీ సరే') {
      confirmEverythingFlagged(false)
      setCommandText('')
      return
    }
    if (lower === 'confirm' || lower === 'ok' || lower === 'yes' || trimmed === 'సరే' || trimmed === 'అవును') {
      confirmHeaderAll()
      confirmMedAll(activeMedIdx, false)
      setCommandText('')
      return
    }
    if (lower === 'unreadable' || trimmed.includes('చదవలేము')) {
      confirmMedAll(activeMedIdx, true)
      setCommandText('')
      return
    }
    const match = /^(name|strength|form|dose|frequency|food|days|instructions)\s+(.+)$/i.exec(trimmed)
    if (match && activeMed) {
      const rawKey = match[1]!.toLowerCase()
      const val = match[2]!.trim()
      const keyMap: Record<string, EditableMedKey> = {
        name: 'name',
        strength: 'strength',
        form: 'form',
        dose: 'dose',
        frequency: 'frequency',
        food: 'food_timing',
        days: 'duration_days',
        instructions: 'instructions',
      }
      const fKey = keyMap[rawKey]!
      const parsedVal = fKey === 'duration_days' && /^\d+$/.test(val) ? Number(val) : val
      updateMedField(activeMedIdx, fKey, parsedVal, 'confirmed')
      setCommandText('')
      return
    }
    setCmdFeedback(
      lang === 'te'
        ? 'ఉదా: "సరే", "confirm", "unreadable", లేదా "name Paracetamol" అని టైప్ చేయండి.'
        : 'Try "confirm", "confirm all", "unreadable", or "name Paracetamol".',
    )
  }

  const handleVoiceCommand = async () => {
    if (!onListenOnce) return
    const spoken = await onListenOnce()
    if (spoken) applyVoiceOrTextCommand(spoken)
  }

  const submitConfirmAll = async () => {
    if (flaggedRemaining > 0) return
    setSaving(true)
    setSaveError(null)
    try {
      if (!draft.is_demo) {
        await confirmPrescriptionRemote(draft)
      }
      const confirmedMeds: ConfirmedMedicine[] = draft.medicines.map((m) => ({
        id: m.id,
        name: String(m.name.value),
        strength: String(m.strength.value),
        form: String(m.form.value),
        dose: String(m.dose.value),
        frequency: String(m.frequency.value),
        parsed_schedule: m.parsed_schedule,
        food_timing: String(m.food_timing.value),
        duration_days: m.duration_days.value,
        instructions: String(m.instructions.value),
      }))
      onConfirmed({
        prescription_id: draft.prescription_id,
        doctor: String(draft.header.doctor.value || UNREADABLE),
        clinic: String(draft.header.clinic.value || ''),
        date: String(draft.header.date.value || ''),
        patient_name: draft.header.patient_name.value ? String(draft.header.patient_name.value) : null,
        patient_age: draft.header.patient_age.value ? String(draft.header.patient_age.value) : null,
        diagnosis: draft.header.diagnosis.value ? String(draft.header.diagnosis.value) : null,
        readers_used: draft.readers_used,
        medicines: confirmedMeds,
        confirmed_at: new Date().toISOString(),
        is_demo: draft.is_demo,
      })
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.forLang(lang) : String(err))
    } finally {
      setSaving(false)
    }
  }

  const renderFieldRow = (
    label: string,
    field: FieldValue<string | number | null>,
    onChange: (val: string) => void,
    onConfirm: () => void,
    onUnreadable: () => void,
    testIdPrefix: string,
  ) => {
    const isFlagged = field.status === 'flagged'
    return (
      <div className={`rx-field ${isFlagged ? 'rx-field-flagged' : ''}`} data-testid={`${testIdPrefix}-row`}>
        <div className="rx-field-top">
          <label>{label}</label>
          <span className={`rx-badge status-${field.status}`}>{field.status}</span>
        </div>
        <div className="rx-field-edit">
          <input
            type="text"
            value={String(field.value ?? '')}
            onChange={(e) => onChange(e.target.value)}
            data-testid={`${testIdPrefix}-input`}
          />
          {isFlagged && (
            <>
              <button type="button" className="pill-btn pill-primary" onClick={onConfirm} data-testid={`${testIdPrefix}-confirm`}>
                <Check size={14} aria-hidden="true" /> {t(lang, 'rxConfirmField')}
              </button>
              <button type="button" className="pill-btn" onClick={onUnreadable} data-testid={`${testIdPrefix}-unreadable`}>
                <Ban size={14} aria-hidden="true" /> {t(lang, 'rxMarkUnreadable')}
              </button>
            </>
          )}
        </div>
        {isFlagged && field.secondary_value && (
          <p className="small">
            Readers: {String(field.primary_value)} vs {String(field.secondary_value)}
          </p>
        )}
      </div>
    )
  }

  const headerHasFlagged = [
    draft.header.doctor,
    draft.header.clinic,
    draft.header.date,
    draft.header.patient_name,
    draft.header.patient_age,
    draft.header.diagnosis,
  ].some((f) => f.status === 'flagged')

  return (
    <section className="screen" data-testid="rx-review-screen">
      <div className="card">
        <div className="rx-card-head">
          <h2 className="screen-title">{t(lang, 'rxReviewTitle')}</h2>
          <button
            type="button"
            className="pill-btn"
            onClick={() => onReadAloud(`${t(lang, 'rxReviewTitle')}. ${t(lang, 'rxFlaggedPending')} ${flaggedRemaining}`)}
            disabled={!canReadAloud}
          >
            <Volume2 size={15} aria-hidden="true" /> {t(lang, 'readAloud')}
          </button>
        </div>
        <p className="small warn-text">
          <TriangleAlert size={14} aria-hidden="true" /> {t(lang, 'rxHandwritingWarn')}
        </p>
        <p className="small" data-testid="rx-flagged-count">
          {t(lang, 'rxFlaggedPending')} <strong>{flaggedRemaining}</strong>
        </p>
      </div>

      <div className="review-split">
        <div className="card review-image-pane">
          <div className="annotated-wrap">
            <img src={pageUrl} alt={`Prescription page ${activePageIdx + 1}`} className="annotated-img" />
            {activeMed?.bbox && (
              <svg className="bbox-overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                <rect
                  x={activeMed.bbox[0]}
                  y={activeMed.bbox[1]}
                  width={Math.max(0.02, activeMed.bbox[2] - activeMed.bbox[0])}
                  height={Math.max(0.02, activeMed.bbox[3] - activeMed.bbox[1])}
                  fill="rgba(245, 158, 11, 0.20)"
                  stroke="#d97706"
                  strokeWidth="0.006"
                />
              </svg>
            )}
          </div>
          {activeMed?.bbox && <CroppedLinePreview imageUrl={pageUrl} bbox={activeMed.bbox} />}
          <div className="btn-row">
            <button type="button" className="pill-btn" onClick={onRetake}>
              <RotateCcw size={15} aria-hidden="true" /> {t(lang, 'rxRetake')}
            </button>
            <button type="button" className="pill-btn" onClick={onAddPage}>
              <FilePlus2 size={15} aria-hidden="true" /> {t(lang, 'rxAddPage')}
            </button>
          </div>
        </div>

        <div className="review-fields-pane">
          <div className="card">
            <div className="rx-card-head">
              <strong>Header</strong>
              {headerHasFlagged && (
                <button type="button" className="pill-btn pill-primary" onClick={confirmHeaderAll} data-testid="hdr-confirm-card">
                  <Check size={14} aria-hidden="true" /> {t(lang, 'rxConfirmField')}
                </button>
              )}
            </div>
            {renderFieldRow(
              'Doctor',
              draft.header.doctor,
              (v) => updateHeader('doctor', v, 'confirmed'),
              () => updateHeader('doctor', String(draft.header.doctor.value), 'confirmed'),
              () => updateHeader('doctor', UNREADABLE, 'marked_unreadable'),
              'hdr-doctor',
            )}
            {renderFieldRow(
              'Clinic',
              draft.header.clinic,
              (v) => updateHeader('clinic', v, 'confirmed'),
              () => updateHeader('clinic', String(draft.header.clinic.value), 'confirmed'),
              () => updateHeader('clinic', UNREADABLE, 'marked_unreadable'),
              'hdr-clinic',
            )}
            {renderFieldRow(
              'Date',
              draft.header.date,
              (v) => updateHeader('date', v, 'confirmed'),
              () => updateHeader('date', String(draft.header.date.value), 'confirmed'),
              () => updateHeader('date', UNREADABLE, 'marked_unreadable'),
              'hdr-date',
            )}
            {(draft.header.patient_name.value || draft.header.patient_name.status === 'flagged') &&
              renderFieldRow(
                'Patient',
                draft.header.patient_name,
                (v) => updateHeader('patient_name', v, 'confirmed'),
                () => updateHeader('patient_name', draft.header.patient_name.value, 'confirmed'),
                () => updateHeader('patient_name', UNREADABLE, 'marked_unreadable'),
                'hdr-patient',
              )}
            {(draft.header.patient_age.value || draft.header.patient_age.status === 'flagged') &&
              renderFieldRow(
                'Age',
                draft.header.patient_age,
                (v) => updateHeader('patient_age', v, 'confirmed'),
                () => updateHeader('patient_age', draft.header.patient_age.value, 'confirmed'),
                () => updateHeader('patient_age', UNREADABLE, 'marked_unreadable'),
                'hdr-age',
              )}
            {(draft.header.diagnosis.value || draft.header.diagnosis.status === 'flagged') &&
              renderFieldRow(
                'Diagnosis (printed)',
                draft.header.diagnosis,
                (v) => updateHeader('diagnosis', v, 'confirmed'),
                () => updateHeader('diagnosis', draft.header.diagnosis.value, 'confirmed'),
                () => updateHeader('diagnosis', UNREADABLE, 'marked_unreadable'),
                'hdr-diagnosis',
              )}
          </div>

          {draft.medicines.length === 0 && (
            <div className="notice notice-warn" data-testid="rx-no-meds-warn">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>
                {lang === 'te'
                  ? 'చేతిరాత నుండి మందులు గుర్తించబడలేదు. దయచేసి కింద "+ మందు జోడించు" నొక్కి మీరే నమోదు చేయండి లేదా ఫోటో మళ్లీ తీయండి.'
                  : 'No medicines were auto-detected from this image (common with handwriting). Add a medicine manually below, or Retake / try Auto mode.'}
              </span>
            </div>
          )}

          {draft.medicines.map((med: ExtractedMedicine, idx: number) => {
            const medHasFlagged = [
              med.name,
              med.strength,
              med.form,
              med.dose,
              med.frequency,
              med.food_timing,
              med.duration_days,
              med.instructions,
            ].some((f) => f.status === 'flagged')

            return (
              <div
                key={med.id}
                className={`card med-review-card ${idx === activeMedIdx ? 'med-active' : ''}`}
                onClick={() => setActiveMedIdx(idx)}
                data-testid={`review-med-${idx}`}
              >
                <div className="rx-card-head">
                  <strong>Medicine #{idx + 1}</strong>
                  {medHasFlagged && (
                    <button
                      type="button"
                      className="pill-btn pill-primary"
                      onClick={(e) => {
                        e.stopPropagation()
                        confirmMedAll(idx, false)
                      }}
                      data-testid={`med-${idx}-confirm-card`}
                    >
                      <Check size={14} aria-hidden="true" /> {t(lang, 'rxConfirmField')} #{idx + 1}
                    </button>
                  )}
                  {med.plausibility_flags.length > 0 && (
                    <span className="warn-pill">
                      <TriangleAlert size={13} aria-hidden="true" /> {t(lang, 'rxPlausibilityWarn')}
                    </span>
                  )}
                </div>
                {med.duplicate_notice && (
                  <p className="notice notice-info" data-testid={`dup-notice-${idx}`}>
                    {t(lang, 'rxDuplicateWarn')} ({med.duplicate_notice.medicine_name})
                  </p>
                )}
                {renderFieldRow(
                  'Medicine',
                  med.name,
                  (v) => updateMedField(idx, 'name', v, 'confirmed'),
                  () => updateMedField(idx, 'name', String(med.name.value), 'confirmed'),
                  () => updateMedField(idx, 'name', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-name`,
                )}
                {med.suggestions.length > 0 && med.name.status === 'flagged' && (
                  <div className="suggestion-row">
                    <span className="small">{t(lang, 'rxSuggestions')}</span>
                    {med.suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="pill-btn"
                        onClick={() => updateMedField(idx, 'name', s, 'confirmed')}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                {renderFieldRow(
                  'Strength',
                  med.strength,
                  (v) => updateMedField(idx, 'strength', v, 'confirmed'),
                  () => updateMedField(idx, 'strength', String(med.strength.value), 'confirmed'),
                  () => updateMedField(idx, 'strength', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-strength`,
                )}
                {(med.form.value !== UNREADABLE || med.form.status === 'flagged') &&
                  renderFieldRow(
                    'Form',
                    med.form,
                    (v) => updateMedField(idx, 'form', v, 'confirmed'),
                    () => updateMedField(idx, 'form', String(med.form.value), 'confirmed'),
                    () => updateMedField(idx, 'form', UNREADABLE, 'marked_unreadable'),
                    `med-${idx}-form`,
                  )}
                {(med.dose.value !== UNREADABLE || med.dose.status === 'flagged') &&
                  renderFieldRow(
                    'Dose',
                    med.dose,
                    (v) => updateMedField(idx, 'dose', v, 'confirmed'),
                    () => updateMedField(idx, 'dose', String(med.dose.value), 'confirmed'),
                    () => updateMedField(idx, 'dose', UNREADABLE, 'marked_unreadable'),
                    `med-${idx}-dose`,
                  )}
                {renderFieldRow(
                  'Frequency',
                  med.frequency,
                  (v) => updateMedField(idx, 'frequency', v, 'confirmed'),
                  () => updateMedField(idx, 'frequency', String(med.frequency.value), 'confirmed'),
                  () => updateMedField(idx, 'frequency', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-frequency`,
                )}
                {renderFieldRow(
                  'Food',
                  med.food_timing,
                  (v) => updateMedField(idx, 'food_timing', v, 'confirmed'),
                  () => updateMedField(idx, 'food_timing', String(med.food_timing.value), 'confirmed'),
                  () => updateMedField(idx, 'food_timing', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-food`,
                )}
                {renderFieldRow(
                  'Days',
                  med.duration_days,
                  (v) => updateMedField(idx, 'duration_days', /^\d+$/.test(v) ? Number(v) : v, 'confirmed'),
                  () => updateMedField(idx, 'duration_days', med.duration_days.value, 'confirmed'),
                  () => updateMedField(idx, 'duration_days', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-days`,
                )}
                {(Boolean(med.instructions.value) || med.instructions.status === 'flagged') &&
                  renderFieldRow(
                    'Instructions',
                    med.instructions,
                    (v) => updateMedField(idx, 'instructions', v, 'confirmed'),
                    () => updateMedField(idx, 'instructions', String(med.instructions.value), 'confirmed'),
                    () => updateMedField(idx, 'instructions', UNREADABLE, 'marked_unreadable'),
                    `med-${idx}-instructions`,
                  )}
              </div>
            )
          })}

          <form
            className="card step-text-bar"
            onSubmit={(e) => {
              e.preventDefault()
              applyVoiceOrTextCommand(commandText)
            }}
          >
            <input
              type="text"
              className="step-text-input"
              value={commandText}
              onChange={(e) => setCommandText(e.target.value)}
              placeholder={t(lang, 'rxVoiceConfirmPlaceholder')}
              data-testid="rx-review-text-cmd"
            />
            <button type="submit" className="pill-btn pill-primary" data-testid="rx-review-text-submit">
              <Send size={14} aria-hidden="true" />
            </button>
            {voiceAvailable && onListenOnce && (
              <button type="button" className="pill-btn" onClick={() => void handleVoiceCommand()} data-testid="rx-review-voice-cmd">
                <Mic size={15} aria-hidden="true" />
              </button>
            )}
          </form>
          {cmdFeedback && <p className="small warn-text">{cmdFeedback}</p>}

          <button
            type="button"
            className="pill-btn"
            onClick={addManualMedicine}
            data-testid="rx-add-med"
          >
            + {lang === 'te' ? 'మందు జోడించు' : 'Add medicine'}
          </button>

          {saveError && (
            <div className="notice notice-error" role="alert">
              {saveError}
            </div>
          )}

          {draft.medicines.length === 0 && (
            <p className="small warn-text">
              <TriangleAlert size={14} aria-hidden="true" />{' '}
              {lang === 'te'
                ? 'సేవ్ చేయడానికి కనీసం ఒక మందును జోడించండి.'
                : 'Add at least one medicine above before confirming.'}
            </p>
          )}

          {flaggedRemaining > 0 && (
            <p className="small warn-text">
              <TriangleAlert size={14} aria-hidden="true" />{' '}
              {lang === 'te'
                ? `అన్నీ నిర్ధారించండి బటన్ తెరుచుకోవడానికి పైన ఉన్న ${flaggedRemaining} హైలైట్ చేసిన ఫీల్డ్‌లను నిర్ధారించండి.`
                : `Confirm or mark unreadable the ${flaggedRemaining} highlighted field(s) above to unlock Confirm all.`}
            </p>
          )}

          <button
            type="button"
            className="big-btn primary"
            disabled={flaggedRemaining > 0 || draft.medicines.length === 0 || saving}
            onClick={() => void submitConfirmAll()}
            data-testid="rx-confirm-all"
          >
            <Check size={20} aria-hidden="true" />
            <span>{t(lang, 'rxConfirmAll')}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
