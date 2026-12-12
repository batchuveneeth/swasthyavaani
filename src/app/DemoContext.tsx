import { createContext, useContext, type ReactNode } from 'react'

const DemoContext = createContext<{ openDemo: () => void }>({ openDemo: () => {} })

export function DemoProvider({ openDemo, children }: { openDemo: () => void; children: ReactNode }) {
  return <DemoContext.Provider value={{ openDemo }}>{children}</DemoContext.Provider>
}

export function useDemo() {
  return useContext(DemoContext)
}