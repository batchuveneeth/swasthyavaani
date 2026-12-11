import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { DemoId } from '../domain/types'
import { DemoProvider } from '../app/DemoContext'
import { useLang } from '../app/LangContext'
import { usePrefs } from '../app/PrefsContext'
import { BottomNav, DemoPanel, Header, ToastBanner } from '../ui/components'

export function AppShell() {
  const { lang, toggleLang } = useLang()
  const { toast, dismissToast } = usePrefs()
  const location = useLocation()
  const navigate = useNavigate()
  const [demoOpen, setDemoOpen] = useState(false)

  const workspace = location.pathname.startsWith('/prescriptions') ? 'prescriptions' : 'symptoms'
  const onWorkspace = (w: 'symptoms' | 'prescriptions') => {
    navigate(w === 'symptoms' ? '/symptoms' : '/prescriptions/scan/capture')
  }

  const onPickDemo = (id: DemoId) => {
    setDemoOpen(false)
    navigate('/symptoms', { state: { demoId: id } })
  }

  const onStartRxDemo = () => {
    setDemoOpen(false)
    navigate('/prescriptions/scan/capture', { state: { loadSample: true } })
  }

  return (
    <div className="app app--with-shell" lang={lang}>
      <div className="app-body" inert={demoOpen}>
        <Header
          lang={lang}
          step="welcome"
          hideStepper
          workspace={workspace}
          onSelectWorkspace={onWorkspace}
          onToggleLang={toggleLang}
          onOpenDemo={() => setDemoOpen(true)}
        />
        <main className={`main ${workspace === 'symptoms' ? 'main-symptoms' : 'main-rx'}`}>
          <DemoProvider openDemo={() => setDemoOpen(true)}>
            <Outlet />
          </DemoProvider>
        </main>
      </div>
      <ToastBanner toast={toast} onDismiss={dismissToast} />
      <BottomNav lang={lang} workspace={workspace} onSelect={onWorkspace} />
      <DemoPanel
        lang={lang}
        open={demoOpen}
        onToggleLang={toggleLang}
        onPick={onPickDemo}
        onStartRxDemo={onStartRxDemo}
        onClose={() => setDemoOpen(false)}
      />
    </div>
  )
}
