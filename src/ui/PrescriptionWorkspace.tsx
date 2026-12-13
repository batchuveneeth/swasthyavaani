import { useEffect, useState } from 'react'
import { Bell, Clapperboard, ScanLine } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { createDemoExtraction } from '../prescription/demoFixtures'
import {
  loadLocalRxLibrary,
  saveLocalRxLibrary,
  type ClientSettings,
} from '../prescription/schedulerClient'
import type { ConfirmedPrescription, ExtractionResult, ParsedSchedule } from '../prescription/types'
import type { SpeakOptions } from '../speech/types'
import { CaptureScreen } from './CaptureScreen'
import { PrescriptionReadAloud } from './PrescriptionReadAloud'
import { RemindersScreen } from './RemindersScreen'
import { ReviewScreen } from './ReviewScreen'

interface BackendPrescriptionList {
  prescriptions: Array<{
    id: string
    doctor: string
    clinic: string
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

export function PrescriptionWorkspace({
  lang,
  settings,
  initialDemo = false,
  canReadAloud,
  voiceAvailable,
  speaking,
  onSpeakSentences,
  onStop,
  onListenOnce,
}: {
  lang: Lang
  settings: ClientSettings
  initialDemo?: boolean
  canReadAloud: boolean
  voiceAvailable: boolean
  speaking: boolean
  onSpeakSentences: (sentences: string[], options?: SpeakOptions) => void
  onStop: () => void
  onListenOnce?: () => Promise<string | null>
}) {
  const [subTab, setSubTab] = useState<'scan' | 'reminders'>('scan')
  const [stage, setStage] = useState<'capture' | 'review' | 'confirmed'>(() => (initialDemo ? 'review' : 'capture'))
  const [extraction, setExtraction] = useState<ExtractionResult | null>(() => (initialDemo ? createDemoExtraction() : null))
  const [capturedFiles, setCapturedFiles] = useState<File[]>([])
  const [library, setLibrary] = useState<ConfirmedPrescription[]>(() => loadLocalRxLibrary())
  const [confirmed, setConfirmed] = useState<ConfirmedPrescription | null>(() => library[0] ?? null)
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
            diagnosis: null,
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
  }, [subTab, stage])

  const handleConfirmed = (c: ConfirmedPrescription) => {
    setConfirmed(c)
    const nextLib = [c, ...library.filter((x) => x.prescription_id !== c.prescription_id)]
    setLibrary(nextLib)
    saveLocalRxLibrary(nextLib)
    setStage('confirmed')
  }

  return (
    <div data-testid="prescription-workspace">
      {confirmed && (
      <div className="subtabs">
        <button
          type="button"
          className={`pill-btn ${subTab === 'scan' ? 'pill-primary' : ''}`}
          onClick={() => setSubTab('scan')}
          data-testid="subtab-scan"
        >
          <ScanLine size={18} aria-hidden="true" /> {t(lang, 'tabScan')}
        </button>
        <button
          type="button"
          className={`pill-btn ${subTab === 'reminders' ? 'pill-primary' : ''}`}
          onClick={() => setSubTab('reminders')}
          data-testid="subtab-reminders"
        >
          <Bell size={18} aria-hidden="true" /> {t(lang, 'tabReminders')}
        </button>
      </div>
      )}

      {scriptedDemoActive && (
        <p className="small with-icon" data-testid="scripted-demo-banner">
          <Clapperboard size={14} aria-hidden="true" /> <strong>{t(lang, 'demoGuideTitle')}</strong>
        </p>
      )}

      {subTab === 'scan' && stage === 'capture' && (
        <CaptureScreen
          lang={lang}
          canReadAloud={canReadAloud}
          onReadAloud={(text) => onSpeakSentences([text])}
          initialFiles={capturedFiles}
          onExtracted={(res, files) => {
            setExtraction(res)
            setCapturedFiles(files)
            setStage('review')
          }}
        />
      )}

      {subTab === 'scan' && stage === 'review' && extraction && (
        <ReviewScreen
          key={extraction.prescription_id}
          lang={lang}
          canReadAloud={canReadAloud}
          voiceAvailable={voiceAvailable}
          onReadAloud={(text) => onSpeakSentences([text])}
          onListenOnce={onListenOnce}
          extraction={extraction}
          onRetake={() => {
            setCapturedFiles([])
            setExtraction(null)
            setStage('capture')
          }}
          onAddPage={() => setStage('capture')}
          onConfirmed={handleConfirmed}
        />
      )}

      {subTab === 'scan' && stage === 'confirmed' && confirmed && (
        <PrescriptionReadAloud
          lang={lang}
          rx={confirmed}
          canReadAloud={canReadAloud}
          speaking={speaking}
          onSpeakSentences={(sentences) => onSpeakSentences(sentences, { rate: settings.voice_speed })}
          onStop={onStop}
          onReminders={() => setSubTab('reminders')}
          onNewScan={() => {
            setExtraction(null)
            setCapturedFiles([])
            setStage('capture')
          }}
        />
      )}

      {subTab === 'reminders' && confirmed && (
        <RemindersScreen
          key={confirmed.prescription_id}
          lang={lang}
          rx={confirmed}
          settings={settings}
          canReadAloud={canReadAloud}
          voiceAvailable={voiceAvailable}
          onReadAloud={(text) => onSpeakSentences([text], { rate: settings.voice_speed })}
          onListenOnce={onListenOnce}
        />
      )}
    </div>
  )
}
