import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type TextSize = 'standard' | 'large' | 'xlarge'

export interface ToastMessage {
  id: string
  tone: 'info' | 'success' | 'error'
  text: string
  actionLabel?: string
  onAction?: () => void
}

interface PrefsContextValue {
  textSize: TextSize
  setTextSize: (s: TextSize) => void
  highContrast: boolean
  setHighContrast: (v: boolean) => void
  reducedMotion: boolean
  setReducedMotion: (v: boolean) => void
  toast: ToastMessage | null
  showToast: (msg: Omit<ToastMessage, 'id'>) => void
  dismissToast: () => void
}

const PrefsContext = createContext<PrefsContextValue | null>(null)

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [textSize, setTextSize] = useState<TextSize>('standard')
  const [highContrast, setHighContrast] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.textSize = textSize
    root.dataset.highContrast = highContrast ? 'true' : 'false'
    root.dataset.reducedMotion = reducedMotion ? 'true' : 'false'
  }, [textSize, highContrast, reducedMotion])

  const dismissToast = useCallback(() => setToast(null), [])

  const showToast = useCallback((msg: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}`
    setToast({ ...msg, id })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr))
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const value = useMemo(
    () => ({
      textSize,
      setTextSize,
      highContrast,
      setHighContrast,
      reducedMotion,
      setReducedMotion,
      toast,
      showToast,
      dismissToast,
    }),
    [textSize, highContrast, reducedMotion, toast, showToast, dismissToast],
  )

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

const defaultPrefs: PrefsContextValue = {
  textSize: 'standard',
  setTextSize: () => {},
  highContrast: false,
  setHighContrast: () => {},
  reducedMotion: false,
  setReducedMotion: () => {},
  toast: null,
  showToast: () => {},
  dismissToast: () => {},
}

export function usePrefs() {
  return useContext(PrefsContext) ?? defaultPrefs
}
