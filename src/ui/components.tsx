import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  Clapperboard,
  FileText,
  HeartPulse,
  Info,
  Keyboard,
  Languages,
  Mic,
  MousePointerClick,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Siren,
  Square,
  Stethoscope,
  TriangleAlert,
  Volume2,
} from 'lucide-react'
import { DEMO_SCENARIOS } from '../domain/demo'
import type { NoticeId, Step } from '../domain/flow'
import { GRID_SYMPTOMS, SYMPTOM_BY_ID } from '../domain/symptoms'
import type { DemoId, Lang, SymptomId, Tier, TriageResult } from '../domain/types'
import type { AppArea, InputMode } from '../input/intents'
import { DEMO_LABELS, NOTICES, STEP_LABELS, TIERS, reasonText, symptomLabel, t } from '../i18n/strings'

// ---------------------------------------------------------------- brand & header

export function LogoMark() {
  return (
    <span className="logo" aria-hidden="true">
      <HeartPulse size={24} strokeWidth={2.4} />
    </span>
  )
}

export function Call108({ lang, size = 'normal' }: { lang: Lang; size?: 'compact' | 'normal' | 'big' }) {
  return (
    <a className={`call108 call108-${size}`} href="tel:108" aria-label={t(lang, 'call108')}>
      <PhoneCall size={size === 'big' ? 30 : 18} strokeWidth={2.4} aria-hidden="true" />
      <span>{size === 'compact' ? '108' : t(lang, 'call108')}</span>
    </a>
  )
}

const STEP_INDEX: Record<Step, number> = { welcome: -1, who: 0, describe: 1, confirm: 2, clarify: 2, followup: 3, result: 4 }

export function Stepper({ step, lang }: { step: Step; lang: Lang }) {
  const current = STEP_INDEX[step]
  if (current < 0) return null
  return (
    <ol className="stepper" aria-label={t(lang, 'progressLabel')}>
      {STEP_LABELS.map((label, i) => (
        <li key={label.en} className={i < current ? 'done' : i === current ? 'current' : ''} aria-current={i === current ? 'step' : undefined}>
          <span className="step-dot">{i < current ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
          <span className="step-label">{label[lang]}</span>
        </li>
      ))}
    </ol>
  )
}

export function Header({
  lang,
  step,
  area,
  onSelectArea,
  onToggleLang,
  onOpenDemo,
}: {
  lang: Lang
  step: Step
  area: AppArea
  onSelectArea: (area: AppArea) => void
  onToggleLang: () => void
  onOpenDemo: () => void
}) {
  return (
    <header className="header">
      <p className="banner" role="note">
        <ShieldCheck size={14} aria-hidden="true" />
        <span>{t(lang, 'banner')}</span> <span className="tag">{t(lang, 'simulated')}</span>
      </p>
      <div className="header-row">
        <div className="brand">
          <LogoMark />
          <div className="brand-text">
            <h1 className="brand-name">
              <span lang="te">స్వాస్థ్యవాణి</span>
            </h1>
            <span className="brand-sub">{t(lang, 'brandSub')}</span>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="pill-btn" onClick={onToggleLang} aria-label={t(lang, 'langSwitchLabel')}>
            <Languages size={16} aria-hidden="true" />
            <span>{lang === 'te' ? 'EN' : 'తె'}</span>
          </button>
          <button type="button" className="pill-btn pill-demo" onClick={onOpenDemo} aria-label={t(lang, 'demo')}>
            <Clapperboard size={16} aria-hidden="true" />
            <span>{t(lang, 'demo')}</span>
          </button>
          <Call108 lang={lang} size="compact" />
        </div>
      </div>
      <nav className="area-tabs" aria-label="Workspace">
        <button
          type="button"
          className={`area-tab ${area === 'triage' ? 'active' : ''}`}
          onClick={() => onSelectArea('triage')}
          aria-pressed={area === 'triage'}
          data-testid="nav-triage"
        >
          <HeartPulse size={16} aria-hidden="true" />
          <span>{t(lang, 'navTriage')}</span>
        </button>
        <button
          type="button"
          className={`area-tab ${area === 'prescription' ? 'active' : ''}`}
          onClick={() => onSelectArea('prescription')}
          aria-pressed={area === 'prescription'}
          data-testid="nav-prescription"
        >
          <FileText size={16} aria-hidden="true" />
          <span>{t(lang, 'navRx')}</span>
        </button>
      </nav>
      {area === 'triage' && <Stepper step={step} lang={lang} />}
    </header>
  )
}

export function InputModeBar({
  lang,
  mode,
  voiceAvailable,
  onChangeMode,
  onReadAloud,
  canReadAloud,
}: {
  lang: Lang
  mode: InputMode
  voiceAvailable: boolean
  onChangeMode: (mode: InputMode) => void
  onReadAloud: () => void
  canReadAloud: boolean
}) {
  return (
    <div className="mode-bar" role="region" aria-label={t(lang, 'modeLabel')}>
      <div className="mode-pills">
        <button
          type="button"
          className={`mode-pill ${mode === 'voice' ? 'active' : ''}`}
          onClick={() => onChangeMode('voice')}
          aria-pressed={mode === 'voice'}
          disabled={!voiceAvailable}
          data-testid="mode-voice"
        >
          <Mic size={15} aria-hidden="true" />
          <span>{t(lang, 'modeVoice')}</span>
        </button>
        <button
          type="button"
          className={`mode-pill ${mode === 'text' ? 'active' : ''}`}
          onClick={() => onChangeMode('text')}
          aria-pressed={mode === 'text'}
          data-testid="mode-text"
        >
          <Keyboard size={15} aria-hidden="true" />
          <span>{t(lang, 'modeText')}</span>
        </button>
        <button
          type="button"
          className={`mode-pill ${mode === 'tap' ? 'active' : ''}`}
          onClick={() => onChangeMode('tap')}
          aria-pressed={mode === 'tap'}
          data-testid="mode-tap"
        >
          <MousePointerClick size={15} aria-hidden="true" />
          <span>{t(lang, 'modeTap')}</span>
        </button>
      </div>
      <button
        type="button"
        className="pill-btn"
        onClick={onReadAloud}
        disabled={!canReadAloud}
        data-testid="read-aloud-btn"
      >
        <Volume2 size={15} aria-hidden="true" />
        <span>{t(lang, 'readAloud')}</span>
      </button>
    </div>
  )
}

export function StepTextCommandBar({
  lang,
  value,
  onChange,
  onSubmit,
}: {
  lang: Lang
  value: string
  onChange: (text: string) => void
  onSubmit: () => void
}) {
  return (
    <form
      className="card step-text-bar"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <input
        type="text"
        className="step-text-input"
        lang={lang}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t(lang, 'stepTextPlaceholder')}
        aria-label={t(lang, 'stepTextPlaceholder')}
        data-testid="step-text-input"
      />
      <button type="submit" className="pill-btn pill-primary" data-testid="step-text-submit">
        <span>{t(lang, 'stepTextSend')}</span>
      </button>
    </form>
  )
}

// ---------------------------------------------------------------- assistant

/** Screen heading that takes focus when the screen appears (screen readers announce the new step). */
export function ScreenTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <h2 className="screen-title" tabIndex={-1} ref={ref}>
      {children}
    </h2>
  )
}

export function SoundBars({ className = '' }: { className?: string }) {
  return (
    <span className={`bars ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}

/** "Vaani", the assistant: an animated avatar plus a speech bubble that holds the screen's question. */
export function Assistant({
  title,
  speaking,
  listening,
  hero = false,
  children,
}: {
  title: ReactNode
  speaking: boolean
  listening: boolean
  hero?: boolean
  children?: ReactNode
}) {
  return (
    <div className={`assistant ${hero ? 'assistant-hero' : ''}`}>
      <div className={`avatar ${speaking ? 'is-speaking' : ''} ${listening ? 'is-listening' : ''}`} aria-hidden="true">
        <span className="avatar-ring" />
        <span className="avatar-face">
          <HeartPulse size={hero ? 40 : 26} strokeWidth={2.2} />
        </span>
      </div>
      <div className="bubble">
        <ScreenTitle>{title}</ScreenTitle>
        {children}
        {speaking && <SoundBars className="bubble-bars" />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- inputs

export type Tone = 'primary' | 'good' | 'warn' | 'danger' | 'neutral' | 'mid'

/** Large tappable answer card with an icon. */
export function Tile({
  icon,
  label,
  onClick,
  tone = 'neutral',
  testId,
  wide = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  tone?: Tone
  testId?: string
  wide?: boolean
}) {
  return (
    <button type="button" className={`tile tone-${tone} ${wide ? 'tile-wide' : ''}`} onClick={onClick} data-testid={testId}>
      <span className="tile-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="tile-label">{label}</span>
    </button>
  )
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

export function BigButton({
  icon,
  label,
  onClick,
  variant = 'secondary',
  testId,
}: {
  icon?: ReactNode
  label: string
  onClick: () => void
  variant?: Variant
  testId?: string
}) {
  return (
    <button type="button" className={`big-btn ${variant}`} onClick={onClick} data-testid={testId}>
      {icon && (
        <span className="icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{label}</span>
    </button>
  )
}

export function MicButton({
  lang,
  listening,
  onClick,
  giant = false,
}: {
  lang: Lang
  listening: boolean
  onClick: () => void
  giant?: boolean
}) {
  return (
    <div className={`mic-wrap ${giant ? 'mic-wrap-giant' : ''}`}>
      <button
        type="button"
        className={`mic ${giant ? 'mic-giant' : ''} ${listening ? 'listening' : ''}`}
        aria-pressed={listening}
        aria-label={listening ? t(lang, 'micListening') : t(lang, 'micSpeak')}
        onClick={onClick}
        data-testid="mic"
      >
        <span className="mic-pulse" aria-hidden="true" />
        <span className="mic-pulse delay" aria-hidden="true" />
        {listening ? <Square size={giant ? 40 : 26} fill="currentColor" aria-hidden="true" /> : <Mic size={giant ? 56 : 28} strokeWidth={2.2} aria-hidden="true" />}
      </button>
      <span className="mic-caption">
        {listening ? (
          <>
            <SoundBars className="mic-bars" /> {t(lang, 'micListening')}
          </>
        ) : giant ? (
          t(lang, 'tapMic')
        ) : (
          t(lang, 'micSpeak')
        )}
      </span>
    </div>
  )
}

/** Mic + live "heard" text, shown on screens that accept spoken answers. */
export function VoiceBar({
  lang,
  available,
  listening,
  interim,
  onMic,
}: {
  lang: Lang
  available: boolean
  listening: boolean
  interim: string
  onMic: () => void
}) {
  if (!available) return null
  return (
    <div className="voice-bar">
      <MicButton lang={lang} listening={listening} onClick={onMic} />
      {listening && interim && (
        <p className="heard" aria-live="polite">
          {t(lang, 'heard')} <span lang={lang}>“{interim}”</span>
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- feedback

const ERROR_NOTICES: ReadonlySet<NoticeId> = new Set([
  'noise',
  'permissionDenied',
  'unsupported',
  'network',
  'storageFailed',
  'notUnderstood',
  'recognitionError',
  'deleteFailed',
])

const RETRY_NOTICES: ReadonlySet<NoticeId> = new Set(['noise', 'network', 'recognitionError'])

export function Notice({ notice, lang, onRetry }: { notice: NoticeId | null; lang: Lang; onRetry?: () => void }) {
  if (!notice) return null
  const isError = ERROR_NOTICES.has(notice)
  return (
    <div className={`notice ${isError ? 'notice-error' : 'notice-info'}`} role={isError ? 'alert' : 'status'} data-testid="notice">
      {isError ? <TriangleAlert size={22} aria-hidden="true" /> : <Info size={22} aria-hidden="true" />}
      <span>{NOTICES[notice][lang]}</span>
      {onRetry && RETRY_NOTICES.has(notice) && (
        <button type="button" className="notice-retry" onClick={onRetry} data-testid="retry-listen">
          <RotateCcw size={20} aria-hidden="true" /> {t(lang, 'retry')}
        </button>
      )}
    </div>
  )
}

export function IconGrid({ lang, onTap, forceOpen }: { lang: Lang; onTap: (s: SymptomId) => void; forceOpen: boolean }) {
  const [open, setOpen] = useState(false)
  const shown = forceOpen || open
  return (
    <section className="grid-section" aria-label={t(lang, 'gridTitle')}>
      {!forceOpen && (
        <button type="button" className={`reveal-btn ${open ? 'open' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span>{open ? t(lang, 'hidePictures') : t(lang, 'showPictures')}</span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      )}
      {forceOpen && <p className="grid-title">{t(lang, 'gridTitle')}</p>}
      {shown && (
        <div className="grid" data-testid="icon-grid">
          {GRID_SYMPTOMS.map((id, i) => (
            <button key={id} type="button" className="grid-item" style={{ animationDelay: `${i * 35}ms` }} onClick={() => onTap(id)}>
              <span className="grid-emoji" aria-hidden="true">
                {SYMPTOM_BY_ID[id].icon}
              </span>
              <span>{symptomLabel(id, lang)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export function SymptomChips({
  lang,
  symptoms,
  uncertainPain,
  onRemove,
}: {
  lang: Lang
  symptoms: readonly SymptomId[]
  uncertainPain: boolean
  onRemove: (s: SymptomId) => void
}) {
  return (
    <ul className="chips" aria-label={t(lang, 'sumSymptoms')}>
      {symptoms.map((id, i) => (
        <li key={id} className="chip" style={{ animationDelay: `${i * 60}ms` }}>
          <span className="chip-emoji" aria-hidden="true">
            {SYMPTOM_BY_ID[id].icon}
          </span>
          <span>{symptomLabel(id, lang)}</span>
          <button
            type="button"
            className="chip-remove"
            onClick={() => onRemove(id)}
            aria-label={`${t(lang, 'remove')}: ${symptomLabel(id, lang)}`}
          >
            ✕
          </button>
        </li>
      ))}
      {uncertainPain && <li className="chip chip-uncertain">❔ {t(lang, 'painUnclear')}</li>}
    </ul>
  )
}

const TIER_ICONS: Record<Tier, typeof Siren> = { emergency: Siren, urgent: Stethoscope, nonurgent: ShieldCheck }

/** Big coloured result card. Holds the screen heading so the result is announced once. */
export function TierHero({ result, lang }: { result: TriageResult; lang: Lang }) {
  const tier = TIERS[result.tier]
  const Icon = TIER_ICONS[result.tier]
  return (
    <section className={`tier tier-${result.tier}`} data-testid={`tier-${result.tier}`}>
      <span className="tier-icon" aria-hidden="true">
        <Icon size={40} strokeWidth={2.2} />
      </span>
      <div className="tier-text">
        <ScreenTitle>{tier.title[lang]}</ScreenTitle>
        <p className="tier-message">{tier.message[lang]}</p>
      </div>
    </section>
  )
}

export function WhyPanel({ result, lang }: { result: TriageResult; lang: Lang }) {
  return (
    <details className="why" data-testid="why">
      <summary>
        <Info size={20} aria-hidden="true" /> {t(lang, 'why')}
        <ChevronDown className="why-chevron" size={20} aria-hidden="true" />
      </summary>
      <ul>
        {result.reasons.map((r) => (
          <li key={`${r.id}-${r.symptom ?? ''}`}>{reasonText(r, lang)}</li>
        ))}
      </ul>
      <p className="small">{t(lang, 'simulatedRules')}</p>
    </details>
  )
}

const DEMO_TIER: Record<DemoId, Tier> = {
  emergency: 'emergency',
  blood: 'emergency',
  urgent: 'urgent',
  nonurgent: 'nonurgent',
  negation: 'nonurgent',
}

export function DemoPanel({
  lang,
  open,
  onPick,
  onPickRxDemo,
  onClose,
}: {
  lang: Lang
  open: boolean
  onPick: (id: DemoId) => void
  onPickRxDemo?: () => void
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])
  if (!open) return null
  return (
    <div className="demo-backdrop" onClick={onClose}>
      <div
        className="demo-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <span className="sheet-handle" aria-hidden="true" />
        <div className="demo-head">
          <h2 id="demo-title">
            <Clapperboard size={22} aria-hidden="true" /> {t(lang, 'demoTitle')}
          </h2>
          <button type="button" className="pill-btn" onClick={onClose} ref={closeRef}>
            {t(lang, 'close')}
          </button>
        </div>
        <p className="small">{t(lang, 'demoHint')}</p>
        {DEMO_SCENARIOS.map((d) => {
          const Icon = TIER_ICONS[DEMO_TIER[d.id]]
          return (
            <button key={d.id} type="button" className={`demo-item demo-${DEMO_TIER[d.id]}`} onClick={() => onPick(d.id)} data-testid={`demo-${d.id}`}>
              <span className="demo-icon" aria-hidden="true">
                <Icon size={22} />
              </span>
              <span className="demo-body">
                <strong>{DEMO_LABELS[d.id][lang]}</strong>
                <span lang="te">“{d.transcript}”</span>
                <span className="subtitle" lang="en">
                  {d.subtitle}
                </span>
              </span>
            </button>
          )
        })}
        {onPickRxDemo && (
          <button type="button" className="demo-item demo-nonurgent" onClick={onPickRxDemo} data-testid="demo-rx-story">
            <span className="demo-icon" aria-hidden="true">
              <FileText size={22} />
            </span>
            <span className="demo-body">
              <strong>{t(lang, 'demoRxBtn')}</strong>
              <span className="subtitle">{t(lang, 'demoRxSub')}</span>
            </span>
          </button>
        )}
      </div>
    </div>
  )
}
