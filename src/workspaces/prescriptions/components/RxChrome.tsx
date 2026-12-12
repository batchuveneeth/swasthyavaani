import { NavLink, useLocation } from 'react-router-dom'
import { BellRing, Check, FolderHeart, ScanLine, Server, SlidersHorizontal } from 'lucide-react'
import { useLang } from '../../../app/LangContext'
import { rx } from '../../../i18n/prescriptions'

export function RxStatusBar() {
  const { lang } = useLang()
  return (
    <div role="status" className="rx-status">
      <span className="rx-status-left">
        <Server size={14} aria-hidden="true" />
        <span>{rx(lang, 'statusBar')}</span>
      </span>
      <span className="rx-status-right">Not medical advice · Check local backend status</span>
    </div>
  )
}

export function RxSubNav() {
  const { lang } = useLang()
  const { pathname } = useLocation()
  const scanActive = pathname.startsWith('/prescriptions/scan/')
  const tabs = [
    { to: '/prescriptions/scan/capture', icon: ScanLine, label: rx(lang, 'scan'), forceActive: scanActive },
    { to: '/prescriptions/reminders', icon: BellRing, label: rx(lang, 'reminders'), forceActive: false },
    { to: '/prescriptions/library', icon: FolderHeart, label: rx(lang, 'library'), forceActive: false },
    { to: '/prescriptions/settings', icon: SlidersHorizontal, label: rx(lang, 'settings'), forceActive: false },
  ]
  return (
    <section className="rx-subnav" aria-label={lang === 'te' ? 'మందుల వర్క్‌స్పేస్' : 'Prescriptions workspace'}>
      <nav className="rx-subnav-grid" aria-label={lang === 'te' ? 'మందుల విభాగాలు' : 'Prescription sections'}>
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) => `rx-subnav-btn ${isActive || t.forceActive ? 'active' : ''}`}
          >
            <t.icon size={16} aria-hidden="true" />
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
      <RxStatusBar />
    </section>
  )
}

export function RxScanStepper({ step }: { step: 1 | 2 | 3 }) {
  const { lang } = useLang()
  const labels = [rx(lang, 'stepCapture'), rx(lang, 'stepVerify'), rx(lang, 'stepConfirmed')]
  const heading =
    step === 1
      ? lang === 'te'
        ? 'దశ 1: మందుల చీటీ ఫోటో & అనుమతి'
        : 'Step 1: Capture & Consent'
      : step === 2
        ? rx(lang, 'verifyTitle')
        : rx(lang, 'confirmedTitle')

  return (
    <section className="rx-scan-stepper" aria-label={rx(lang, 'scan')}>
      <div className="stepper-head">
        <h2 className="rx-step-heading">{heading}</h2>
        <span className="rx-step-pill font-mono">{step} / 3</span>
      </div>
      <ol className="rx-step-ol">
        {labels.map((label, i) => {
          const n = i + 1
          const done = n < step
          const current = n === step
          return (
            <li key={label} className={done ? 'done' : current ? 'current' : ''} aria-current={current ? 'step' : undefined}>
              <span className="step-dot">{done ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : n}</span>
              <span className="step-label">{label}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
