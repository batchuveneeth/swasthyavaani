import { useEffect, useState } from 'react'
import { Bell, Clapperboard, FolderHeart, ScanLine } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { createDemoExtraction } from '../prescription/demoFixtures'
import { deletePrescriptionRemote } from '../prescription/api'
import {
  deleteReminderLog,
  loadLocalRxLibrary,
  saveLocalRxLibrary,
  type ClientSettings,
} from '../prescription/schedulerClient'
import type { ConfirmedPrescription, ExtractionResult, ParsedSchedule } from '../prescription/types'
import { AskScreen } from './AskScreen'
import { CaptureScreen } from './CaptureScreen'
import { LibraryScreen } from './LibraryScreen'
import { PrescriptionReadAloud } from './PrescriptionReadAloud'
import { RemindersScreen } from './RemindersScreen'
import { ReviewScreen } from './ReviewScreen'
import { BackButton, VoiceDock } from './components'
import type { RxVoice } from './useVoiceStep'

interface BackendPrescriptionList {
  prescriptions: Array<{
    id: string
    doctor: string
    clinic: string
    diagnosis?: string | null
    date: string
    status: string
    medicines: Array<{
      id: string
      name: string
      strength: string
      form: string
      dose: string
      frequency: string
      parsed_schedule: ParsedSchedule
      food_timing: string
      duration_days: string
      confirmed: boolean
    }>
  }>
}

type View = 'capture' | 'review' | 'library' | 'confirmed' | 'ask' | 'reminders'

export function PrescriptionWorkspace({
  lang,
  settings,
  initialDemo = false,
  voice,
}: {
  lang: Lang
  settings: ClientSettings
  initialDemo?: boolean
  voice: RxVoice
}) {
  const navigate = useNavigate()
  const [view, setView] = useState<View>(() => (initialDemo ? 'review' : 'capture'))
  const [extraction, setExtraction] = useState<ExtractionResult | null>(() => (initialDemo ? createDemoExtraction() : null))
  const [capturedFiles, setCapturedFiles] = useState<File[]>([])
  const [library, setLibrary] = useState<ConfirmedPrescription[]>(() => loadLocalRxLibrary())
  const [confirmed, setConfirmed] = useState<ConfirmedPrescription | null>(() => library[0] ?? null)
  const [question, setQuestion] = useState<string | null>(null)
  const [scriptedDemoActive] = useState(initialDemo)

  // Hydrate confirmed prescriptions from SQLite backend when available (runs only when user enters Prescriptions tab)
  useEffect(() => {
    if (initialDemo) return
    let alive = true
    void fetch('/api/prescriptions')
      .then((res) => (res.ok ? (res.json() as Promise<BackendPrescriptionList>) : null))
      .then((data) => {
        if (!alive || !data) return
        const remoteConfirmed: ConfirmedPrescription[] = data.prescriptions
          .filter((p) => p.status === 'active' || p.status === 'archived')
          .map((p) => ({
            prescription_id: p.id,
            doctor: p.doctor,
            clinic: p.clinic,
            date: p.date,
            patient_name: null,
            patient_age: null,
            diagnosis: p.diagnosis ?? null,
            readers_used: { primary: 'sqlite', secondary: null, fallback_triggered: false },
            confirmed_at: p.date,
            medicines: p.medicines.map((m) => ({
              id: m.id,
              name: m.name,
              strength: m.strength,
              form: m.form,
              dose: m.dose,
              frequency: m.frequency,
              parsed_schedule: m.parsed_schedule,
              food_timing: m.food_timing,
              duration_days: /^\d+$/.test(m.duration_days) ? Number(m.duration_days) : m.duration_days,
              instructions: '',
            })),
          }))
        if (remoteConfirmed.length > 0) {
          setLibrary((prev) => {
            const merged = [...remoteConfirmed]
            for (const item of prev) {
              if (!merged.some((r) => r.prescription_id === item.prescription_id)) merged.push(item)
            }
            saveLocalRxLibrary(merged)
            return merged
          })
          setConfirmed((prev) => prev ?? remoteConfirmed[0] ?? null)
        }
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [initialDemo])

  // Each step opens at the top of the page
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view])

  const handleConfirmed = (c: ConfirmedPrescription) => {
    setConfirmed(c)
    const nextLib = [c, ...library.filter((x) => x.prescription_id !== c.prescription_id)]
    setLibrary(nextLib)
    saveLocalRxLibrary(nextLib)
    setExtraction(null)
    setCapturedFiles([])
    setView('confirmed')
  }

  /** An unchecked reading is not kept: its photo is removed from the server too. */
  const dropDraft = () => {
    if (extraction && !extraction.is_demo) void deletePrescriptionRemote(extraction.prescription_id).catch(() => undefined)
    setExtraction(null)
  }

  const handleDelete = async (rx: ConfirmedPrescription) => {
    if (!rx.is_demo) await deletePrescriptionRemote(rx.prescription_id)
    deleteReminderLog(rx.prescription_id)
    const next = library.filter((x) => x.prescription_id !== rx.prescription_id)
    setLibrary(next)
    saveLocalRxLibrary(next)
    setConfirmed((c) => (c?.prescription_id === rx.prescription_id ? (next[0] ?? null) : c))
  }

  const openAsk = (asked?: string) => {
    setQuestion(asked ?? null)
    setView('ask')
  }

  const startNewScan = () => {
    setExtraction(null)
    setCapturedFiles([])
    setView('capture')
  }

  const onBack = () => {
    if (view === 'review') {
      dropDraft()
      setView('capture')
    } else if (view === 'library') setView('capture')
    else if (view === 'confirmed') setView('library')
    else setView('confirmed')
  }

  const tabs = [
    { id: 'subtab-scan', label: 'tabScan', Icon: ScanLine, view: 'capture', on: view === 'capture' },
    { id: 'subtab-library', label: 'rxLibraryTitle', Icon: FolderHeart, view: 'library', on: view === 'library' || view === 'confirmed' || view === 'ask' },
    ...(confirmed ? [{ id: 'subtab-reminders', label: 'tabReminders', Icon: Bell, view: 'reminders', on: view === 'reminders' } as const] : []),
  ] as const

  return (
    <div data-testid="prescription-workspace">
      {view !== 'review' && (
        <div className="subtabs">
          {tabs.map(({ id, label, Icon, view: to, on }) => (
            <button key={id} type="button" className={`pill-btn ${on ? 'pill-primary' : ''}`} aria-pressed={on} onClick={() => setView(to)} data-testid={id}>
              <Icon size={18} aria-hidden="true" /> {t(lang, label)}
            </button>
          ))}
        </div>
      )}
      {view !== 'capture' && <BackButton lang={lang} onBack={onBack} />}

      {scriptedDemoActive && (
        <p className="small with-icon demo-note" data-testid="scripted-demo-banner">
          <Clapperboard size={14} aria-hidden="true" /> <strong>{t(lang, 'demoGuideTitle')}</strong>
        </p>
      )}

      {view === 'capture' && (
        <CaptureScreen
          lang={lang}
          voice={voice}
          initialFiles={capturedFiles}
          onClear={() => setCapturedFiles([])}
          onLeave={() => void navigate('/symptoms', { replace: true })}
          onExtracted={(res, files) => {
            setExtraction(res)
            setCapturedFiles(files)
            setView('review')
          }}
        />
      )}

      {view === 'review' && extraction && (
        <ReviewScreen
          key={extraction.prescription_id}
          lang={lang}
          voice={voice}
          extraction={extraction}
          onRetake={() => {
            dropDraft()
            setCapturedFiles([])
            setView('capture')
          }}
          onAddPage={onBack}
          onConfirmed={handleConfirmed}
        />
      )}

      {view === 'library' && (
        <LibraryScreen
          lang={lang}
          items={library}
          voice={voice}
          onOpen={(rx) => {
            setConfirmed(rx)
            setView('confirmed')
          }}
          onAsk={(rx, asked) => {
            setConfirmed(rx)
            openAsk(asked)
          }}
          onDelete={handleDelete}
          onNewScan={startNewScan}
        />
      )}

      {view === 'ask' && confirmed && (
        <AskScreen key={confirmed.prescription_id} lang={lang} rx={confirmed} voice={voice} firstQuestion={question} onDone={onBack} />
      )}

      {view === 'confirmed' && confirmed && (
        <PrescriptionReadAloud
          lang={lang}
          rx={confirmed}
          voice={voice}
          onAsk={openAsk}
          onReminders={() => setView('reminders')}
          onNewScan={startNewScan}
        />
      )}

      {view === 'reminders' && confirmed && (
        <RemindersScreen
          key={confirmed.prescription_id}
          lang={lang}
          rx={confirmed}
          settings={settings}
          voice={voice}
        />
      )}
      {voice.message && (
        <p className="notice notice-info" role="status" data-testid="rx-voice-message">
          {voice.message}
        </p>
      )}
      <VoiceDock lang={lang} available={voice.micAvailable} listening={voice.listening} speaking={voice.speaking} interim={voice.interim} onMic={() => voice.convo?.tapMic()} />
    </div>
  )
}
