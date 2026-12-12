import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { fetchAiStatus, type AiProvider, type AiStatus } from '../ai/client'

/** Symptom-understanding AI server status, checked once per app load. Off = the app uses its built-in rules. */
export interface AiInfo {
  status: AiStatus
  provider: AiProvider
}

const AiContext = createContext<AiInfo>({ status: 'off', provider: 'unknown' })

export function useAiStatusCheck(): AiInfo {
  const [info, setInfo] = useState<AiInfo>({ status: 'checking', provider: 'unknown' })
  useEffect(() => {
    const ctrl = new AbortController()
    void fetchAiStatus(ctrl.signal).then((provider) => {
      if (ctrl.signal.aborted) return
      setInfo(provider ? { status: 'on', provider } : { status: 'off', provider: 'unknown' })
    })
    return () => ctrl.abort()
  }, [])
  return info
}

export function AiProviderContext({ value, children }: { value: AiInfo; children: ReactNode }) {
  return <AiContext.Provider value={value}>{children}</AiContext.Provider>
}

export function useAi(): AiInfo {
  return useContext(AiContext)
}
