import { useEffect, useState } from 'react'
import { Bell, BookOpen, Clapperboard, RefreshCw, ScanLine, Settings, ShieldCheck } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { createDemoExtraction } from '../prescription/demoFixtures'
import {
  loadLocalRxLibrary,
  saveLocalRxLibrary,
  type ClientSettings,
} from '../prescription/schedulerClient'
import type { ConfirmedPrescription, ExtractionResult } from '../prescription/types'
import type { SpeakOptions } from '../speech/types'
import { CaptureScreen } from './CaptureScreen'
import { LibraryScreen } from './LibraryScreen'
import { PrescriptionReadAloud } from './PrescriptionReadAloud'
import { RemindersScreen } from './RemindersScreen'
import { ReviewScreen } from './ReviewScreen'
import { SettingsScreen } from './SettingsScreen'

interface HealthStatus {
  status: string
  local_only: boolean
  readers: {
    gemini_configured: boolean
    ollama_configured: boolean
    primary_configured: string
    secondary_configured: string
  }
}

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
      frequency: string
      food_timing: string
      duration_days: string
      confirmed: boolean
    }>
  }>
}

function mapFrequencyFallback(freq: string) {
  const upper = freq.toUpperCase()
  if (upper === 'SOS' || upper === 'PRN') {
    return { kind: 'sos', morning: 0, afternoon: 0, night: 0, bedtime: 0, interval_hours: null, times_per_day: 0, is_sos: true, alternate_days: false, weekly: false }
  }
  if (upper === 'OD') {
    return { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 0, bedtime: 0, interval_hours: null, times_per_day: 1, is_sos: false, alternate_days: false, weekly: false }
  }
  if (upper === 'BD' || upper === 'BID' || freq === '1-0-1') {
    return { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 1, bedtime: 0, interval_hours: null, times_per_day: 2, is_sos: false, alternate_days: false, weekly: false }
  }
  if (upper === 'TDS' || upper === 'TID' || freq === '1-1-1') {
    return { kind: 'fixed_slots', morning: 1, afternoon: 1, night: 1, bedtime: 0, interval_hours: null, times_per_day: 3, is_sos: false, alternate_days: false, weekly: false }
  }
  return { kind: 'fixed_slots', morning: 1, afternoon: 0, night: 0, bedtime: 0, interval_hours: null, times_per_day: 1, is_sos: false, alternate_days: false, weekly: false }
}

export function PrescriptionWorkspace({
  lang,
  settings,
  initialDemo = false,
  onUpdateSettings,
  onToggleLang,
  onDeleteEverything,
  canReadAloud,
  voiceAvailable,
  speaking,
  onSpeakSentences,
  onPause,
  onResume,
  onListenOnce,
}: {
  lang: Lang
  settings: ClientSettings
  initialDemo?: boolean
  onUpdateSettings: (next: ClientSettings) => void
  onToggleLang: () => void
  onDeleteEverything: () => void
  canReadAloud: boolean
  voiceAvailable: boolean
  speaking: boolean
  onSpeakSentences: (sentences: string[], options?: SpeakOptions) => void
  onPause: () => void
  onResume: () => void
  onListenOnce?: () => Promise<string | null>
}) {
  const [subTab, setSubTab] = useState<'scan' | 'reminders' | 'library' | 'settings'>('scan')
  const [stage, setStage] = useState<'capture' | 'review' | 'confirmed'>(() => (initialDemo ? 'review' : 'capture'))
  const [extraction, setExtraction] = useState<ExtractionResult | null>(() => (initialDemo ? createDemoExtraction() : null))
  const [capturedFiles, setCapturedFiles] = useState<File[]>([])
  const [library, setLibrary] = useState<ConfirmedPrescription[]>(() => loadLocalRxLibrary())
  const [archivedIds, setArchivedIds] = useState<string[]>([])
  const [confirmed, setConfirmed] = useState<ConfirmedPrescription | null>(() => library[0] ?? null)
  const [checking, setChecking] = useState(false)
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [offlineNote, setOfflineNote] = useState(false)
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
              dose: '1 ' + m.form,
              frequency: m.frequency,
              parsed_schedule: mapFrequencyFallback(m.frequency),
              food_timing: m.food_timing,
              duration_days: /^\d+$/.test(m.duration_days) ? Number(m.duration_days) : m.duration_days,
              instructions: '',
            })),
          }))
        const archived = data.prescriptions.filter((p) => p.status === 'archived').map((p) => p.id)
        if (remoteConfirmed.length > 0) {
          setArchivedIds((prev) => Array.from(new Set([...prev, ...archived])))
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

  const checkBackend = async () => {
    setChecking(true)
    setOfflineNote(false)
    try {
      const res = await fetch('/api/health', { method: 'GET' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setHealth((await res.json()) as HealthStatus)
    } catch {
      setHealth(null)
      setOfflineNote(true)
    } finally {
      setChecking(false)
    }
  }

  const handleConfirmed = (c: ConfirmedPrescription) => {
    setConfirmed(c)
    const nextLib = [c, ...library.filter((x) => x.prescription_id !== c.prescription_id)]
    setLibrary(nextLib)
    saveLocalRxLibrary(nextLib)
    setStage('confirmed')
  }

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ library, settings }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'swasthyavaani-export.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDeleteAll = () => {
    setLibrary([])
    setArchivedIds([])
    setConfirmed(null)
    setExtraction(null)
    setCapturedFiles([])
    setStage('capture')
    onDeleteEverything()
  }

  return (
    <div data-testid="prescription-workspace">
      <div className="subtabs" role="tablist" aria-label="Prescription tools">
        <button
          type="button"
          className={`pill-btn ${subTab === 'scan' ? 'pill-primary' : ''}`}
          onClick={() => setSubTab('scan')}
          data-testid="subtab-scan"
        >
          <ScanLine size={15} aria-hidden="true" /> {t(lang, 'tabScan')}
        </button>
        <button
          type="button"
          className={`pill-btn ${subTab === 'reminders' ? 'pill-primary' : ''}`}
          onClick={() => setSubTab('reminders')}
          data-testid="subtab-reminders"
        >
          <Bell size={15} aria-hidden="true" /> {t(lang, 'tabReminders')}
        </button>
        <button
          type="button"
          className={`pill-btn ${subTab === 'library' ? 'pill-primary' : ''}`}
          onClick={() => setSubTab('library')}
          data-testid="subtab-library"
        >
          <BookOpen size={15} aria-hidden="true" /> {t(lang, 'tabLibrary')}
        </button>
        <button
          type="button"
          className={`pill-btn ${subTab === 'settings' ? 'pill-primary' : ''}`}
          onClick={() => setSubTab('settings')}
          data-testid="subtab-settings"
        >
          <Settings size={15} aria-hidden="true" /> {t(lang, 'tabSettings')}
        </button>
      </div>

      <div className="card rx-status-bar">
        {scriptedDemoActive && (
          <p className="small with-icon" data-testid="scripted-demo-banner">
            <Clapperboard size={14} aria-hidden="true" /> <strong>{t(lang, 'demoGuideTitle')}</strong>
          </p>
        )}
        <div className="rx-card-head">
          <span className="small">{t(lang, 'rxNotMedical')}</span>
          <button type="button" className="pill-btn" onClick={() => void checkBackend()} disabled={checking} data-testid="rx-check-backend">
            <RefreshCw size={14} aria-hidden="true" />
            <span>{t(lang, 'rxBackendCheck')}</span>
          </button>
        </div>
        {health && (
          <p className="small with-icon" data-testid="rx-backend-status">
            <ShieldCheck size={14} aria-hidden="true" /> {t(lang, 'rxBackendOnline')} ({health.readers.primary_configured}
            {health.readers.secondary_configured ? ` + ${health.readers.secondary_configured}` : ''}
            {health.local_only ? ' · LOCAL_ONLY' : ''})
          </p>
        )}
        {offlineNote && (
          <p className="small" data-testid="rx-backend-offline">
            {t(lang, 'rxBackendOffline')}
          </p>
        )}
        <p className="disclaimer" data-testid="rx-disclaimer">
          {t(lang, 'disclaimer')}
        </p>
      </div>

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
          voiceAvailable={voiceAvailable}
          speaking={speaking}
          onSpeakSentences={onSpeakSentences}
          onPause={onPause}
          onResume={onResume}
          onListenOnce={onListenOnce}
          onNewScan={() => {
            setExtraction(null)
            setCapturedFiles([])
            setStage('capture')
          }}
        />
      )}

      {subTab === 'reminders' && (
        <RemindersScreen
          key={`${confirmed?.prescription_id ?? 'none'}-${settings.meal_times.morning}-${settings.meal_times.afternoon}-${settings.meal_times.night}`}
          lang={lang}
          rx={confirmed}
          settings={settings}
          canReadAloud={canReadAloud}
          voiceAvailable={voiceAvailable}
          onReadAloud={(text) => onSpeakSentences([text], { rate: settings.voice_speed })}
          onListenOnce={onListenOnce}
        />
      )}

      {subTab === 'library' && (
        <LibraryScreen
          lang={lang}
          items={library}
          archivedIds={archivedIds}
          canReadAloud={canReadAloud}
          onReadAloud={(text) => onSpeakSentences([text], { rate: settings.voice_speed })}
          onOpenRx={(rx) => {
            setConfirmed(rx)
            setStage('confirmed')
            setSubTab('scan')
          }}
          onToggleArchive={(id) => {
            const willArchive = !archivedIds.includes(id)
            setArchivedIds((prev) => (willArchive ? [...prev, id] : prev.filter((x) => x !== id)))
            if (!id.startsWith('rx_demo')) {
              void fetch(`/api/prescriptions/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: willArchive ? 'archived' : 'active' }),
              }).catch(() => undefined)
            }
          }}
          onDeleteRx={(id) => {
            const next = library.filter((x) => x.prescription_id !== id)
            setLibrary(next)
            saveLocalRxLibrary(next)
            if (confirmed?.prescription_id === id) setConfirmed(next[0] ?? null)
            if (!id.startsWith('rx_demo')) {
              void fetch(`/api/prescriptions/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => undefined)
            }
          }}
        />
      )}

      {subTab === 'settings' && (
        <SettingsScreen
          lang={lang}
          settings={settings}
          canReadAloud={canReadAloud}
          voiceAvailable={voiceAvailable}
          onToggleLang={onToggleLang}
          onUpdateSettings={onUpdateSettings}
          onExportData={handleExport}
          onDeleteAll={handleDeleteAll}
          onReadAloud={(text) => onSpeakSentences([text], { rate: settings.voice_speed })}
          onListenOnce={onListenOnce}
        />
      )}
    </div>
  )
}
