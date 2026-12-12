import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { SAMPLE_ARCHIVED_PRESCRIPTION, SAMPLE_PAGES, SAMPLE_PRESCRIPTION } from '../../domain/prescriptions/sample'
import {
  clearPrescriptionData,
  defaultRxSettings,
  loadLibrary,
  loadReminders,
  loadSettings,
  loadSosLogs,
  saveLibrary,
  saveReminders,
  saveSettings,
  saveSosLogs,
  saveToLibrary,
} from '../../domain/prescriptions/storage'
import type {
  ExtractedPrescription,
  MedicineLine,
  PrescriptionPage,
  QAMessage,
  ReaderMode,
  ReminderDose,
  RxSettings,
  SosDose,
} from '../../domain/prescriptions/types'
import type { Lang } from '../../domain/types'
import { usePrefs } from '../../app/PrefsContext'
import { answerPrescriptionQuestion } from './qa'

interface RxContextValue {
  readerMode: ReaderMode
  setReaderMode: (m: ReaderMode) => void
  pages: PrescriptionPage[]
  addPage: (label?: string, previewUrl?: string | null) => void
  retakePage: (id: string) => void
  uploadedImageUrl: string | null
  setUploadedImageUrl: (url: string | null) => void
  draft: ExtractedPrescription | null
  loadSample: () => void
  setDraftField: (field: 'doctor' | 'clinic' | 'date', value: string) => void
  updateMedicine: (id: string, patch: Partial<MedicineLine>) => void
  confirmDraft: () => ExtractedPrescription | null
  confirmed: ExtractedPrescription | null
  openConfirmed: (rx: ExtractedPrescription) => void
  qa: QAMessage[]
  ask: (text: string, lang: Lang) => void
  library: ExtractedPrescription[]
  refreshLibrary: () => void
  toggleArchivePrescription: (id: string) => void
  deletePrescription: (id: string) => void
  restoreSampleLibrary: () => void
  reminders: ReminderDose[]
  updateReminder: (id: string, status: ReminderDose['status']) => void
  addTestReminder: () => void
  timeSkipDemo: (mode: '24h' | 'end') => void
  sosLogs: SosDose[]
  addSosLog: (medicineName: string, reason: string) => void
  settings: RxSettings
  patchSettings: (p: Partial<RxSettings>) => void
  deleteAllRx: () => void
  resetDemo: () => void
}

const RxContext = createContext<RxContextValue | null>(null)

export function RxProvider({ children }: { children: ReactNode }) {
  const { setTextSize, setHighContrast, setReducedMotion } = usePrefs()
  const [readerMode, setReaderMode] = useState<ReaderMode>('local')
  const [pages, setPages] = useState<PrescriptionPage[]>(() => [...SAMPLE_PAGES])
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null)
  const [draft, setDraft] = useState<ExtractedPrescription | null>(null)
  const [confirmed, setConfirmed] = useState<ExtractedPrescription | null>(null)
  const [qa, setQa] = useState<QAMessage[]>([])
  const [library, setLibrary] = useState<ExtractedPrescription[]>(() => loadLibrary())
  const [reminders, setReminders] = useState<ReminderDose[]>(() => loadReminders())
  const [sosLogs, setSosLogs] = useState<SosDose[]>(() => loadSosLogs())
  const [settings, setSettings] = useState<RxSettings>(() => loadSettings())

  useEffect(() => {
    setTextSize(settings.textSize)
    setHighContrast(settings.highContrast)
    setReducedMotion(settings.reducedMotion)
  }, [settings.textSize, settings.highContrast, settings.reducedMotion, setTextSize, setHighContrast, setReducedMotion])

  const loadSample = useCallback(() => {
    const sample = structuredClone(SAMPLE_PRESCRIPTION)
    sample.readerLabel =
      readerMode === 'cloud'
        ? { te: 'క్లౌడ్ రీడర్ (Gemini · SIMULATED)', en: 'Cloud Reader (Gemini · SIMULATED)' }
        : { te: 'స్థానిక రీడర్ (నమూనా · SIMULATED)', en: 'Local Reader (Sample · SIMULATED)' }
    setDraft(sample)
    setConfirmed(sample)
    setQa([])
  }, [readerMode])

  const addPage = useCallback((label?: string, previewUrl?: string | null) => {
    setPages((prev) => {
      const n = prev.length + 1
      return [
        ...prev,
        {
          id: `p-${Date.now()}`,
          label: { te: label || `పేజీ ${n}`, en: label || `Page ${n}` },
          qualityScore: 95,
          qualityNote: { te: 'స్పష్టంగా ఉంది — చదవడానికి సిద్ధం', en: 'Clear — ready to read' },
          previewUrl: previewUrl ?? null,
        },
      ]
    })
  }, [])

  const retakePage = useCallback((id: string) => {
    setPages((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              qualityScore: 94,
              qualityNote: { te: 'మళ్ళీ తీయబడింది · స్పష్టంగా ఉంది', en: 'Retaken · Clear' },
              warnings: undefined,
            }
          : p,
      ),
    )
  }, [])

  const setDraftField = useCallback((field: 'doctor' | 'clinic' | 'date', value: string) => {
    setDraft((d) => (d ? { ...d, [field]: value } : d))
  }, [])

  const updateMedicine = useCallback((id: string, patch: Partial<MedicineLine>) => {
    setDraft((d) => {
      if (!d) return d
      return {
        ...d,
        medicines: d.medicines.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }
    })
  }, [])

  const confirmDraft = useCallback(() => {
    if (!draft) return null
    const rx: ExtractedPrescription = {
      ...draft,
      imageDataUrl: uploadedImageUrl ?? draft.imageDataUrl,
      simulated: true,
    }
    setConfirmed(rx)
    saveToLibrary(rx)
    setLibrary(loadLibrary())
    return rx
  }, [draft, uploadedImageUrl])

  const openConfirmed = useCallback((rx: ExtractedPrescription) => {
    setConfirmed(rx)
    setQa([])
  }, [])

  const ask = useCallback(
    (text: string, lang: Lang) => {
      const trimmed = text.trim()
      if (!trimmed) return
      const userMsg: QAMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed, lang }
      const reply = answerPrescriptionQuestion(trimmed, lang, confirmed)
      const bot: QAMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: reply.text,
        lang,
        uncertain: reply.uncertain,
        ambiguousMedicines: reply.ambiguousMedicines,
        refusal: reply.refusal,
      }
      setQa((q) => [...q, userMsg, bot])
    },
    [confirmed],
  )

  const refreshLibrary = useCallback(() => setLibrary(loadLibrary()), [])

  const toggleArchivePrescription = useCallback((id: string) => {
    setLibrary((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, archived: !item.archived } : item))
      saveLibrary(next)
      return next
    })
  }, [])

  const deletePrescription = useCallback((id: string) => {
    setLibrary((prev) => {
      const next = prev.filter((item) => item.id !== id)
      saveLibrary(next)
      return next
    })
  }, [])

  const restoreSampleLibrary = useCallback(() => {
    const next = [structuredClone(SAMPLE_PRESCRIPTION), structuredClone(SAMPLE_ARCHIVED_PRESCRIPTION)]
    saveLibrary(next)
    setLibrary(next)
  }, [])

  const updateReminder = useCallback((id: string, status: ReminderDose['status']) => {
    setReminders((list) => {
      const next = list.map((r) => (r.id === id ? { ...r, status } : r))
      saveReminders(next)
      return next
    })
  }, [])

  const addTestReminder = useCallback(() => {
    setReminders((list) => {
      const hasPending = list.some((r) => r.status === 'pending')
      if (hasPending) return list
      const testDose: ReminderDose = {
        id: `r-test-${Date.now()}`,
        medicineId: 'm1',
        medicineName: 'Metformin 500 mg',
        time: settings.mealTimes.morning,
        status: 'pending',
        mealTag: { te: 'పరీక్ష అలారం · SIMULATED', en: 'Test reminder · SIMULATED' },
      }
      const next = [testDose, ...list]
      saveReminders(next)
      return next
    })
  }, [settings.mealTimes.morning])

  const timeSkipDemo = useCallback((mode: '24h' | 'end') => {
    setReminders((list) => {
      const next = list.map((r) => {
        if (mode === 'end') return { ...r, status: 'taken' as const }
        if (r.status === 'upcoming') return { ...r, status: 'pending' as const }
        return r
      })
      saveReminders(next)
      return next
    })
  }, [])

  const addSosLog = useCallback((medicineName: string, reason: string) => {
    const trimmed = medicineName.trim()
    if (!trimmed) return
    const entry: SosDose = {
      id: `sos-${Date.now()}`,
      medicineName: trimmed,
      when: 'Today · Just now',
      reason: reason.trim() || 'As needed',
    }
    setSosLogs((prev) => {
      const next = [entry, ...prev]
      saveSosLogs(next)
      return next
    })
  }, [])

  const patchSettings = useCallback((p: Partial<RxSettings>) => {
    setSettings((s) => {
      const next: RxSettings = {
        ...s,
        ...p,
        mealTimes: p.mealTimes ? { ...s.mealTimes, ...p.mealTimes } : s.mealTimes,
      }
      saveSettings(next)
      return next
    })
  }, [])

  const deleteAllRx = useCallback(() => {
    clearPrescriptionData()
    setLibrary([])
    setReminders([])
    setSosLogs([])
    setDraft(null)
    setConfirmed(null)
    setQa([])
    setSettings(structuredClone(defaultRxSettings))
  }, [])

  const resetDemo = useCallback(() => {
    setDraft(null)
    setConfirmed(null)
    setQa([])
  }, [])

  const value = useMemo(
    () => ({
      readerMode,
      setReaderMode,
      pages,
      addPage,
      retakePage,
      uploadedImageUrl,
      setUploadedImageUrl,
      draft,
      loadSample,
      setDraftField,
      updateMedicine,
      confirmDraft,
      confirmed,
      openConfirmed,
      qa,
      ask,
      library,
      refreshLibrary,
      toggleArchivePrescription,
      deletePrescription,
      restoreSampleLibrary,
      reminders,
      updateReminder,
      addTestReminder,
      timeSkipDemo,
      sosLogs,
      addSosLog,
      settings,
      patchSettings,
      deleteAllRx,
      resetDemo,
    }),
    [
      readerMode,
      pages,
      addPage,
      retakePage,
      uploadedImageUrl,
      draft,
      loadSample,
      setDraftField,
      updateMedicine,
      confirmDraft,
      confirmed,
      openConfirmed,
      qa,
      ask,
      library,
      refreshLibrary,
      toggleArchivePrescription,
      deletePrescription,
      restoreSampleLibrary,
      reminders,
      updateReminder,
      addTestReminder,
      timeSkipDemo,
      sosLogs,
      addSosLog,
      settings,
      patchSettings,
      deleteAllRx,
      resetDemo,
    ],
  )

  return <RxContext.Provider value={value}>{children}</RxContext.Provider>
}

export function useRx() {
  const ctx = useContext(RxContext)
  if (!ctx) throw new Error('useRx must be used within RxProvider')
  return ctx
}
