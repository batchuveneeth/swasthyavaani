import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { fetchAiStatus, type AiStatus } from '../ai/client'

/** Triage AI status (inside the backend), checked once per app load. Off = the app uses its built-in rules. */
const AiContext = createContext<AiStatus>('off')

export function useAiStatusCheck(): AiStatus {
  const [status, setStatus] = useState<AiStatus>('checking')
  useEffect(() => {
    const ctrl = new AbortController()
    void fetchAiStatus(ctrl.signal).then((on) => {
      if (!ctrl.signal.aborted) setStatus(on ? 'on' : 'off')
    })
    return () => ctrl.abort()
  }, [])
  return status
}

export function AiProviderContext({ value, children }: { value: AiStatus; children: ReactNode }) {
  return <AiContext.Provider value={value}>{children}</AiContext.Provider>
}

export function useAi(): AiStatus {
  return useContext(AiContext)
}
