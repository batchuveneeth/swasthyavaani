import { useEffect, useMemo, useRef, useState } from 'react'
import { Ban, Check, FilePlus2, Pencil, RotateCcw, TriangleAlert } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { ApiError, confirmPrescriptionRemote, decryptedPageUrl } from '../prescription/api'
import { parseFrequency } from '../prescription/frequency'
import { medicineReadAloudSentence } from '../prescription/readAloud'
import { interpretReviewAnswer } from '../prescription/voiceCommands'
import { ListenButton } from './components'
import { useVoiceStep, type RxVoice } from './useVoiceStep'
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

function toConfirmed(m: ExtractedMedicine): ConfirmedMedicine {
  return {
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
  }
}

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
  voice,
  extraction,
  onRetake,
  onAddPage,
  onConfirmed,
}: {
  lang: Lang
  voice: RxVoice
  extraction: ExtractionResult
  onRetake: () => void
  onAddPage: () => void
  onConfirmed: (confirmed: ConfirmedPrescription) => void
}) {
  const [draft, setDraft] = useState<ExtractionResult>(extraction)
  const [activeMedIdx, setActiveMedIdx] = useState(0)
  /** Medicines opened with the Edit button; otherwise only doubtful fields are shown. */
  const [editing, setEditing] = useState<ReadonlySet<string>>(new Set())
  /** While the user types, the app stays quiet. */
  const [typing, setTyping] = useState(false)
  /** The medicine the user said is wrong, or whose timing was just corrected by voice: it is asked about again. */
  const [fixing, setFixing] = useState<string | null>(null)
  const [recheck, setRecheck] = useState<string | null>(null)
  const [saveDeclined, setSaveDeclined] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const flaggedRemaining = useMemo(() => countFlagged(draft), [draft])
  const activeMed = draft.medicines[activeMedIdx] ?? draft.medicines[0]
  const activePageIdx = activeMed?.page_index ?? 0
  const pageUrl =
    draft.is_demo && draft.demo_page_urls?.[activePageIdx]
      ? draft.demo_page_urls[activePageIdx]!
      : draft.pages[activePageIdx]?.preview_data_url || decryptedPageUrl(draft.prescription_id, activePageIdx)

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
        i === medIdx
          ? {
              ...m,
              [key]: { ...m[key], value, status },
              // Read-aloud and reminders use the schedule, so it must follow a corrected frequency
              ...(key === 'frequency' ? { parsed_schedule: parseFrequency(String(value)) } : {}),
            }
          : m,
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

  const addManualMedicine = () => {
    const blank = (value: string): FieldValue<string> => ({ value, primary_value: value, secondary_value: null, status: 'flagged', flag_reasons: ['single_reader'] })
    const newMed: ExtractedMedicine = {
      id: `med_manual_${Date.now().toString(36)}`,
      name: { value: '', primary_value: '', secondary_value: null, status: 'flagged', flag_reasons: ['single_reader'] },
      // Nothing is pre-filled: the user enters what the prescription says, or marks it unreadable
      strength: blank(UNREADABLE),
      form: { ...blank(UNREADABLE), status: 'confirmed' },
      dose: blank(UNREADABLE),
      frequency: blank(UNREADABLE),
      parsed_schedule: parseFrequency(UNREADABLE),
      food_timing: { ...blank('any'), status: 'confirmed' },
      duration_days: blank(UNREADABLE),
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

  // A medicine without a name cannot be saved
  const canSave = flaggedRemaining === 0 && draft.medicines.length > 0 && draft.medicines.every((m) => String(m.name.value).trim()) && !saving

  const submitConfirmAll = async () => {
    if (!canSave) return
    setSaving(true)
    setSaveError(null)
    try {
      if (!draft.is_demo) {
        await confirmPrescriptionRemote(draft)
      }
      const confirmedMeds = draft.medicines.map(toConfirmed)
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
          <label htmlFor={`${testIdPrefix}-input`}>{label}</label>
          {isFlagged && <span className="rx-badge status-flagged">{t(lang, 'rxCheckThis')}</span>}
        </div>
        <div className="rx-field-edit">
          <input
            id={`${testIdPrefix}-input`}
            type="text"
            value={field.value === UNREADABLE ? '' : String(field.value ?? '')}
            placeholder={field.value === UNREADABLE ? t(lang, 'rxVCannotRead') : undefined}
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
  // Only doubtful details are shown. Uses the original reading, so a row stays while it is being edited.
  const showHeader = Object.values(extraction.header).some((f) => f.status === 'flagged')

  // ---- The spoken check: one doubtful medicine at a time, then save.
  const medFields = (m: ExtractedMedicine) =>
    [
      [m.strength, 'rxFStrength'],
      [m.dose, 'rxFDose'],
      [m.form, 'rxFForm'],
      [m.food_timing, 'rxFFood'],
      [m.instructions, 'rxFInstr'],
    ] as const
  const spokenMedicine = (m: ExtractedMedicine): string[] => [
    medicineReadAloudSentence(toConfirmed(m), lang),
    // The sentence leaves these out, so a doubtful one is said on its own
    ...medFields(m)
      .filter(([f, label]) => f.status === 'flagged' && (f.value === UNREADABLE || label === 'rxFForm' || label === 'rxFInstr'))
      .map(([f, label]) => `${t(lang, label)}: ${f.value === UNREADABLE ? t(lang, 'rxVCannotRead') : f.value}.`),
  ]
  const spokenHeader = (
    [
      ['doctor', 'rxFDoctor'],
      ['clinic', 'rxFClinic'],
      ['date', 'rxFDate'],
      ['patient_name', 'rxFPatient'],
      ['patient_age', 'rxFAge'],
      ['diagnosis', 'rxFDiagnosis'],
    ] as const
  )
    .filter(([k]) => draft.header[k].status === 'flagged')
    .map(([k, label]) => {
      const v = draft.header[k].value
      return `${t(lang, label)}: ${!v || v === UNREADABLE ? t(lang, 'rxVCannotRead') : v}.`
    })

  const hasFlag = (m: ExtractedMedicine) => [m.name, m.frequency, m.duration_days, ...medFields(m).map(([f]) => f)].some((f) => f.status === 'flagged')
  const askIdx = draft.medicines.findIndex((m) => m.id === fixing || m.id === recheck || hasFlag(m))
  const askMed = askIdx >= 0 ? draft.medicines[askIdx] : undefined
  const neverAsked = draft.medicines.filter((m) => {
    const original = extraction.medicines.find((o) => o.id === m.id)
    return original && !hasFlag(original)
  })

  let step: string | null
  let say: string[]
  if (typing || saving || draft.medicines.length === 0 || (askMed && !String(askMed.name.value).trim())) {
    step = draft.medicines.length === 0 && !typing ? 'none' : null
    say = [t(lang, 'rxNoMeds')]
  } else if (headerHasFlagged) {
    step = 'header'
    say = [t(lang, 'rxReviewTitle'), ...spokenHeader, t(lang, 'rxVIsRight')]
  } else if (askMed && askMed.id === fixing) {
    step = `fix:${askMed.id}`
    say = [t(lang, 'rxVFix')]
  } else if (askMed) {
    step = `ask:${askMed.id}:${askMed.frequency.value}`
    say = [...spokenMedicine(askMed), t(lang, 'rxVIsRight')]
  } else if (saveDeclined) {
    step = 'declined'
    say = [t(lang, 'rxVFix')]
  } else {
    step = `save:${saveError ?? ''}`
    say = [...(saveError ? [saveError] : []), ...neverAsked.map((m) => medicineReadAloudSentence(toConfirmed(m), lang)), t(lang, 'rxVSave')]
  }

  const openForEdit = (ids: string[]) => setEditing((prev) => new Set([...prev, ...ids]))

  useVoiceStep(
    voice,
    step,
    say,
    (text) => {
      const answer = interpretReviewAnswer(text)
      if (!answer) return false
      if (answer.kind === 'replay') {
        voice.convo?.replay()
        return true
      }
      if (step === 'header') {
        if (answer.kind === 'yes') confirmHeaderAll()
        else if (answer.kind === 'no' || answer.kind === 'unreadable') {
          // Names and dates do not affect how medicines are taken: mark them unreadable and go on
          setDraft((prev) => {
            const header = { ...prev.header }
            for (const k of Object.keys(header) as EditableHeaderKey[])
              if (header[k].status === 'flagged') header[k] = { ...header[k], value: UNREADABLE, status: 'marked_unreadable' }
            return { ...prev, header }
          })
        } else return false
        return true
      }
      if (askMed) {
        if (answer.kind === 'timing') {
          updateMedField(askIdx, 'frequency', answer.frequency, 'confirmed')
          setFixing(null)
          setRecheck(askMed.id) // read it back before accepting it
        } else if (answer.kind === 'yes') {
          if (fixing === askMed.id) return false // "yes" does not say what to change
          confirmMedAll(askIdx)
          setRecheck(null)
        } else if (answer.kind === 'no') {
          setActiveMedIdx(askIdx)
          openForEdit([askMed.id])
          setRecheck(null)
          setFixing(askMed.id)
        } else {
          // Wrong, but the user cannot say how: the whole medicine is unreadable, so it gets no reminder
          if (fixing === askMed.id) {
            for (const key of ['name', 'strength', 'dose', 'frequency', 'duration_days'] as const) updateMedField(askIdx, key, UNREADABLE, 'marked_unreadable')
          }
          confirmMedAll(askIdx, true)
          setFixing(null)
          setRecheck(null)
        }
        return true
      }
      if (step?.startsWith('save') && answer.kind === 'yes') {
        void submitConfirmAll()
        return true
      }
      if (step?.startsWith('save') && answer.kind === 'no') {
        openForEdit(draft.medicines.map((m) => m.id))
        setSaveDeclined(true)
        return true
      }
      return false
    },
    step !== 'none' && step !== 'declined',
  )

  return (
    <section
      className="screen"
      data-testid="rx-review-screen"
      onFocus={(e) => {
        if (e.target instanceof HTMLInputElement) setTyping(true)
      }}
      onBlur={(e) => {
        if (!(e.target instanceof HTMLInputElement) || e.relatedTarget instanceof HTMLInputElement) return
        setTyping(false)
        setFixing(null) // corrected by typing: carry on from here
        setSaveDeclined(false)
      }}
    >
      <div className="assistant">
        {voice.canSpeak && <ListenButton label={t(lang, 'listenNow')} speaking={voice.speaking} onClick={() => voice.convo?.replay()} />}
        <h2 className="screen-title">{t(lang, 'rxReviewTitle')}</h2>
      </div>
      <p className="small" data-testid="rx-flagged-count" data-count={flaggedRemaining}>
        {t(lang, 'rxFlaggedPending')} <strong>{flaggedRemaining}</strong>
      </p>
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
          {showHeader && (
          <div className="card">
            <div className="rx-card-head">
              <strong>{t(lang, 'rxHeaderCard')}</strong>
              {headerHasFlagged && (
                <button type="button" className="pill-btn pill-primary" onClick={confirmHeaderAll} data-testid="hdr-confirm-card">
                  <Check size={14} aria-hidden="true" /> {t(lang, 'rxConfirmField')}
                </button>
              )}
            </div>
            {extraction.header.doctor.status === 'flagged' && renderFieldRow(
              t(lang, 'rxFDoctor'),
              draft.header.doctor,
              (v) => updateHeader('doctor', v, 'confirmed'),
              () => updateHeader('doctor', String(draft.header.doctor.value), 'confirmed'),
              () => updateHeader('doctor', UNREADABLE, 'marked_unreadable'),
              'hdr-doctor',
            )}
            {extraction.header.clinic.status === 'flagged' && renderFieldRow(
              t(lang, 'rxFClinic'),
              draft.header.clinic,
              (v) => updateHeader('clinic', v, 'confirmed'),
              () => updateHeader('clinic', String(draft.header.clinic.value), 'confirmed'),
              () => updateHeader('clinic', UNREADABLE, 'marked_unreadable'),
              'hdr-clinic',
            )}
            {extraction.header.date.status === 'flagged' && renderFieldRow(
              t(lang, 'rxFDate'),
              draft.header.date,
              (v) => updateHeader('date', v, 'confirmed'),
              () => updateHeader('date', String(draft.header.date.value), 'confirmed'),
              () => updateHeader('date', UNREADABLE, 'marked_unreadable'),
              'hdr-date',
            )}
            {extraction.header.patient_name.status === 'flagged' &&
              renderFieldRow(
                t(lang, 'rxFPatient'),
                draft.header.patient_name,
                (v) => updateHeader('patient_name', v, 'confirmed'),
                () => updateHeader('patient_name', draft.header.patient_name.value, 'confirmed'),
                () => updateHeader('patient_name', UNREADABLE, 'marked_unreadable'),
                'hdr-patient',
              )}
            {extraction.header.patient_age.status === 'flagged' &&
              renderFieldRow(
                t(lang, 'rxFAge'),
                draft.header.patient_age,
                (v) => updateHeader('patient_age', v, 'confirmed'),
                () => updateHeader('patient_age', draft.header.patient_age.value, 'confirmed'),
                () => updateHeader('patient_age', UNREADABLE, 'marked_unreadable'),
                'hdr-age',
              )}
            {extraction.header.diagnosis.status === 'flagged' &&
              renderFieldRow(
                t(lang, 'rxFDiagnosis'),
                draft.header.diagnosis,
                (v) => updateHeader('diagnosis', v, 'confirmed'),
                () => updateHeader('diagnosis', draft.header.diagnosis.value, 'confirmed'),
                () => updateHeader('diagnosis', UNREADABLE, 'marked_unreadable'),
                'hdr-diagnosis',
              )}
          </div>
          )}

          {draft.medicines.length === 0 && (
            <div className="notice notice-warn" data-testid="rx-no-meds-warn">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>
                {t(lang, 'rxNoMeds')}
              </span>
            </div>
          )}

          {draft.medicines.map((med: ExtractedMedicine, idx: number) => {
            const original = extraction.medicines.find((m) => m.id === med.id)
            // Uses the original reading, so a field stays on screen while it is being corrected
            const show = (key: EditableMedKey) => !original || editing.has(med.id) || original[key].status === 'flagged'

            return (
              <div
                key={med.id}
                className={`card med-review-card ${idx === (askIdx >= 0 ? askIdx : activeMedIdx) ? 'med-active' : ''}`}
                onClick={() => setActiveMedIdx(idx)}
                data-testid={`review-med-${idx}`}
              >
                <p className="lead" data-testid={`review-sentence-${idx}`}>
                  {med.name.value ? medicineReadAloudSentence(toConfirmed(med), lang) : `${t(lang, 'rxFName')} ${idx + 1}`}
                </p>
                {med.plausibility_flags.length > 0 && (
                  <p className="notice notice-error">
                    <TriangleAlert size={20} aria-hidden="true" /> <span>{t(lang, 'rxPlausibilityWarn')}</span>
                  </p>
                )}
                {med.duplicate_notice && (
                  <p className="notice notice-info" data-testid={`dup-notice-${idx}`}>
                    {t(lang, 'rxDuplicateWarn')} ({med.duplicate_notice.medicine_name})
                  </p>
                )}
                {show('name') && renderFieldRow(
                  t(lang, 'rxFName'),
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
                {show('strength') && renderFieldRow(
                  t(lang, 'rxFStrength'),
                  med.strength,
                  (v) => updateMedField(idx, 'strength', v, 'confirmed'),
                  () => updateMedField(idx, 'strength', String(med.strength.value), 'confirmed'),
                  () => updateMedField(idx, 'strength', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-strength`,
                )}
                {show('form') &&
                  renderFieldRow(
                    t(lang, 'rxFForm'),
                    med.form,
                    (v) => updateMedField(idx, 'form', v, 'confirmed'),
                    () => updateMedField(idx, 'form', String(med.form.value), 'confirmed'),
                    () => updateMedField(idx, 'form', UNREADABLE, 'marked_unreadable'),
                    `med-${idx}-form`,
                  )}
                {show('dose') &&
                  renderFieldRow(
                    t(lang, 'rxFDose'),
                    med.dose,
                    (v) => updateMedField(idx, 'dose', v, 'confirmed'),
                    () => updateMedField(idx, 'dose', String(med.dose.value), 'confirmed'),
                    () => updateMedField(idx, 'dose', UNREADABLE, 'marked_unreadable'),
                    `med-${idx}-dose`,
                  )}
                {show('frequency') && renderFieldRow(
                  t(lang, 'rxFFreq'),
                  med.frequency,
                  (v) => updateMedField(idx, 'frequency', v, 'confirmed'),
                  () => updateMedField(idx, 'frequency', String(med.frequency.value), 'confirmed'),
                  () => updateMedField(idx, 'frequency', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-frequency`,
                )}
                {show('food_timing') && renderFieldRow(
                  t(lang, 'rxFFood'),
                  med.food_timing,
                  (v) => updateMedField(idx, 'food_timing', v, 'confirmed'),
                  () => updateMedField(idx, 'food_timing', String(med.food_timing.value), 'confirmed'),
                  () => updateMedField(idx, 'food_timing', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-food`,
                )}
                {show('duration_days') && renderFieldRow(
                  t(lang, 'rxFDays'),
                  med.duration_days,
                  (v) => updateMedField(idx, 'duration_days', /^\d+$/.test(v) ? Number(v) : v, 'confirmed'),
                  () => updateMedField(idx, 'duration_days', med.duration_days.value, 'confirmed'),
                  () => updateMedField(idx, 'duration_days', UNREADABLE, 'marked_unreadable'),
                  `med-${idx}-days`,
                )}
                {show('instructions') &&
                  renderFieldRow(
                    t(lang, 'rxFInstr'),
                    med.instructions,
                    (v) => updateMedField(idx, 'instructions', v, 'confirmed'),
                    () => updateMedField(idx, 'instructions', String(med.instructions.value), 'confirmed'),
                    () => updateMedField(idx, 'instructions', UNREADABLE, 'marked_unreadable'),
                    `med-${idx}-instructions`,
                  )}
                {original && !editing.has(med.id) && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setEditing((prev) => new Set(prev).add(med.id))}
                    data-testid={`med-${idx}-edit`}
                  >
                    <Pencil size={16} aria-hidden="true" /> {t(lang, 'editText')}
                  </button>
                )}
              </div>
            )
          })}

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

          <button
            type="button"
            className="big-btn primary"
            disabled={!canSave}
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
