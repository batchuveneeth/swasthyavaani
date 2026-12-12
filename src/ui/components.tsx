import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  AlertCircle,
  Bandage,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Droplets,
  FileText,
  HeartPulse,
  Info,
  Mic,
  PhoneCall,
  PlayCircle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Square,
  Stethoscope,
  Thermometer,
  TriangleAlert,
  Volume2,
  WifiOff,
  Wind,
  X,
} from 'lucide-react'
import type { AiProvider, AiStatus } from '../ai/client'
import { DEMO_SCENARIOS } from '../domain/demo'
import type { NoticeId, Step } from '../domain/flow'
import { GRID_SYMPTOMS, SYMPTOM_BY_ID } from '../domain/symptoms'
import type { DemoId, Lang, SymptomId, Tier, TriageResult } from '../domain/types'
import { DEMO_LABELS, NOTICES, STEP_LABELS, TIERS, reasonText, symptomLabel, t } from '../i18n/strings'
import type { ToastMessage } from '../app/PrefsContext'

// ---------------------------------------------------------------- brand & header

export function LogoMark() {
  return (
    <span className="logo" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 4V24M8 14H20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M5 10.5C3.7 12.6 3.7 15.4 5 17.5" stroke="#FFB68E" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M23 10.5C24.3 12.6 24.3 15.4 23 17.5" stroke="#FFB68E" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export function Call108({ lang, size = 'normal' }: { lang: Lang; size?: 'compact' | 'normal' | 'big' }) {
  const label = size === 'compact' ? t(lang, 'call108Compact') : t(lang, 'call108')
  return (
    <a className={`call108 call108-${size}`} href="tel:108" aria-label={t(lang, 'call108')}>
      <PhoneCall size={size === 'big' ? 22 : 17} strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </a>
  )
}

const STEP_INDEX: Record<Step, number> = { welcome: -1, who: 0, describe: 1, confirm: 2, clarify: 2, followup: 3, result: 4 }

export function Stepper({ step, lang }: { step: Step; lang: Lang }) {
  const current = STEP_INDEX[step]
  if (current < 0) return null
  return (
    <section className="stepper-wrap" aria-label={t(lang, 'progressLabel')}>
      <div className="stepper-head">
        <span className="stepper-title">
          {current + 1}. {STEP_LABELS[current]![lang]}
        </span>
        <span className="stepper-fraction font-mono">
          {current + 1} / {STEP_LABELS.length}
        </span>
      </div>
      <ol className="stepper">
        {STEP_LABELS.map((label, i) => {
          const done = i < current
          const isCurrent = i === current
          return (
            <li
              key={label.en}
              className={done ? 'done' : isCurrent ? 'current' : ''}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="step-dot">
                {done ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : i + 1}
              </span>
              <span className="step-label">{label[lang]}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function Header({
  lang,
  step = 'welcome',
  hideStepper = false,
  workspace = 'symptoms',
  onSelectWorkspace,
  aiStatus = 'checking',
  aiProvider = 'unknown',
  onToggleLang,
  onOpenDemo,
}: {
  lang: Lang
  step?: Step
  hideStepper?: boolean
  workspace?: 'symptoms' | 'prescriptions'
  onSelectWorkspace?: (w: 'symptoms' | 'prescriptions') => void
  /** Symptom AI server status (the prescription backend is separate). */
  aiStatus?: AiStatus
  aiProvider?: AiProvider
  onToggleLang: () => void
  onOpenDemo: () => void
}) {
  return (
    <header className="header">
      <div className="banner-bar">
        <div className="banner-inner">
          <p className="banner" role="note">
            <ShieldAlert size={15} aria-hidden="true" />
            <span>
              {t(lang, 'banner')} · {t(lang, 'simulated')}
            </span>
            {aiStatus !== 'checking' && (
              <span
                className={`tag ${aiStatus === 'on' ? 'tag-ai' : 'tag-rules'}`}
                title={t(lang, aiStatus === 'on' ? 'aiOnTitle' : 'aiOffTitle')}
                data-testid="ai-status"
                data-ai={aiStatus}
              >
                {aiStatus === 'on' && <Sparkles size={11} aria-hidden="true" />} {t(lang, aiStatus === 'on' ? `aiOn_${aiProvider}` : 'aiOff')}
              </span>
            )}
          </p>
          <span className="banner-sub">{t(lang, 'safetySub')}</span>
        </div>
      </div>
      <div className="header-inner">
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

          {onSelectWorkspace && (
            <nav className="desktop-nav" aria-label={lang === 'te' ? 'ప్రధాన విభాగాలు' : 'Main workspaces'}>
              <button
                type="button"
                className={`desktop-nav-btn ${workspace === 'symptoms' ? 'active' : ''}`}
                aria-current={workspace === 'symptoms' ? 'page' : undefined}
                onClick={() => onSelectWorkspace('symptoms')}
              >
                <Stethoscope size={17} aria-hidden="true" />
                <span>{t(lang, 'workspaceSymptoms')}</span>
              </button>
              <button
                type="button"
                className={`desktop-nav-btn ${workspace === 'prescriptions' ? 'active' : ''}`}
                aria-current={workspace === 'prescriptions' ? 'page' : undefined}
                onClick={() => onSelectWorkspace('prescriptions')}
              >
                <FileText size={17} aria-hidden="true" />
                <span>{t(lang, 'navPrescriptions')}</span>
              </button>
            </nav>
          )}

          <div className="header-actions">
            <div className="lang-switch" role="group" aria-label={t(lang, 'langSwitchLabel')}>
              <button
                type="button"
                className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
                aria-pressed={lang === 'en'}
                aria-label={lang === 'te' ? t(lang, 'langSwitchLabel') : undefined}
                onClick={() => lang !== 'en' && onToggleLang()}
              >
                EN
              </button>
              <button
                type="button"
                className={`lang-btn ${lang === 'te' ? 'active' : ''}`}
                aria-pressed={lang === 'te'}
                aria-label={lang === 'en' ? t(lang, 'langSwitchLabel') : undefined}
                onClick={() => lang !== 'te' && onToggleLang()}
              >
                తె
              </button>
            </div>
            <button type="button" className="demo-chip desktop-only-demo" onClick={onOpenDemo}>
              <PlayCircle size={17} aria-hidden="true" /> {t(lang, 'demo')}
            </button>
            <Call108 lang={lang} size="compact" />
          </div>
        </div>

        <div className="header-workspace mobile-only-bar">
          <span className="workspace-label">
            {workspace === 'symptoms' ? (
              <>
                <Stethoscope size={16} aria-hidden="true" /> {t(lang, 'workspaceSymptoms')}
              </>
            ) : (
              <>
                <FileText size={16} aria-hidden="true" /> {t(lang, 'navPrescriptions')}
              </>
            )}
          </span>
          <button type="button" className="demo-chip" onClick={onOpenDemo}>
            <PlayCircle size={16} aria-hidden="true" /> {t(lang, 'demo')}
          </button>
        </div>
      </div>
      {!hideStepper && <Stepper step={step} lang={lang} />}
    </header>
  )
}

export function BottomNav({
  lang,
  workspace,
  onSelect,
}: {
  lang: Lang
  workspace: 'symptoms' | 'prescriptions'
  onSelect: (w: 'symptoms' | 'prescriptions') => void
}) {
  return (
    <nav className="bottom-nav" aria-label={lang === 'te' ? 'ప్రధాన మెనూ' : 'Main menu'}>
      <button
        type="button"
        className={`bottom-nav-item ${workspace === 'symptoms' ? 'active' : ''}`}
        aria-current={workspace === 'symptoms' ? 'page' : undefined}
        onClick={() => onSelect('symptoms')}
        data-testid="nav-symptom"
      >
        <Stethoscope size={20} strokeWidth={workspace === 'symptoms' ? 2.25 : 2} aria-hidden="true" />
        <span>{t(lang, 'workspaceSymptoms')}</span>
      </button>
      <button
        type="button"
        className={`bottom-nav-item ${workspace === 'prescriptions' ? 'active' : ''}`}
        aria-current={workspace === 'prescriptions' ? 'page' : undefined}
        onClick={() => onSelect('prescriptions')}
        data-testid="nav-prescription"
      >
        <FileText size={20} strokeWidth={workspace === 'prescriptions' ? 2.25 : 2} aria-hidden="true" />
        <span>{t(lang, 'navPrescriptions')}</span>
      </button>
    </nav>
  )
}

export function VoiceDock({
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
    <div className="voice-dock" role="region" aria-label={t(lang, 'micDockTitle')}>
      <div className="voice-dock-inner">
        <button
          type="button"
          className={`voice-dock-mic ${listening ? 'listening' : ''}`}
          aria-pressed={listening}
          aria-label={listening ? t(lang, 'micListening') : t(lang, 'micSpeak')}
          onClick={onMic}
          data-testid="mic"
        >
          {listening ? <Square size={22} fill="currentColor" aria-hidden="true" /> : <Mic size={22} strokeWidth={2.2} aria-hidden="true" />}
        </button>
        <div className="voice-dock-text">
          <p className="voice-dock-title">{t(lang, 'micDockTitle')}</p>
          <p className="voice-dock-hint">{listening && interim ? `“${interim}”` : t(lang, 'micBarExample')}</p>
        </div>
      </div>
    </div>
  )
}

export function ToastBanner({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  if (!toast) return null
  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={`sv-toast sv-toast-${toast.tone}`}
    >
      <div className="sv-toast-body">
        {toast.tone === 'error' ? <TriangleAlert size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
        <span>{toast.text}</span>
      </div>
      <div className="sv-toast-actions">
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            className="sv-toast-action"
            onClick={() => {
              toast.onAction?.()
              onDismiss()
            }}
          >
            {toast.actionLabel}
          </button>
        )}
        <button type="button" className="sv-toast-close" aria-label="Dismiss" onClick={onDismiss}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  cancelLabel,
  confirmLabel,
  danger = false,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  description: string
  cancelLabel: string
  confirmLabel: string
  danger?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  if (!open) return null
  return (
    <div className="demo-backdrop" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="sv-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      >
        <div className="sv-dialog-head">
          <div>
            <h3 id="confirm-dialog-title" className="sv-dialog-title">
              {title}
            </h3>
            <p className="sv-dialog-desc">{description}</p>
          </div>
          <button type="button" className="sv-icon-close" aria-label={cancelLabel} onClick={onCancel}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="sv-dialog-actions">
          <button type="button" className="big-btn secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`big-btn ${danger ? 'danger-solid' : 'primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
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

/** "Vaani", the assistant: clean editorial prompt header with animated avatar + read-aloud action. */
export function Assistant({
  title,
  speaking,
  listening,
  hero = false,
  onReadAloud,
  readAloudLabel,
  children,
}: {
  title: ReactNode
  speaking: boolean
  listening: boolean
  hero?: boolean
  onReadAloud?: () => void
  readAloudLabel?: string
  children?: ReactNode
}) {
  return (
    <div className={`assistant ${hero ? 'assistant-hero' : ''}`}>
      <div className={`avatar ${speaking ? 'is-speaking' : ''} ${listening ? 'is-listening' : ''}`} aria-hidden="true">
        <span className="avatar-ring" />
        <span className="avatar-face">
          <HeartPulse size={hero ? 32 : 22} strokeWidth={2.2} />
        </span>
      </div>
      <div className="prompt-content">
        <div className="bubble-head">
          <div className="bubble-title-wrap">
            <ScreenTitle>{title}</ScreenTitle>
            {children}
          </div>
          {onReadAloud && readAloudLabel && (
            <button type="button" className="listen-accent-btn" onClick={onReadAloud}>
              <Volume2 size={17} aria-hidden="true" />
              <span>{readAloudLabel}</span>
            </button>
          )}
        </div>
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
  sublabel,
  onClick,
  tone = 'neutral',
  testId,
  wide = false,
  selected = false,
}: {
  icon: ReactNode
  label: string
  sublabel?: string
  onClick: () => void
  tone?: Tone
  testId?: string
  wide?: boolean
  selected?: boolean
}) {
  return (
    <button
      type="button"
      className={`tile tone-${tone} ${wide ? 'tile-wide' : ''} ${selected ? 'tile-selected' : ''}`}
      aria-pressed={selected || undefined}
      onClick={onClick}
      data-testid={testId}
    >
      <span className="tile-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="tile-copy">
        <span className="tile-label">{label}</span>
        {sublabel && <span className="tile-sublabel">{sublabel}</span>}
      </span>
      {selected && <CheckCircle2 size={20} className="tile-check" aria-hidden="true" />}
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
  disabled = false,
}: {
  icon?: ReactNode
  label: string
  onClick: () => void
  variant?: Variant
  testId?: string
  disabled?: boolean
}) {
  return (
    <button type="button" className={`big-btn ${variant}`} onClick={onClick} data-testid={testId} disabled={disabled}>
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
        {listening ? <Square size={giant ? 28 : 22} fill="currentColor" aria-hidden="true" /> : <Mic size={giant ? 34 : 24} strokeWidth={2.2} aria-hidden="true" />}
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
      {isError ? <TriangleAlert size={20} aria-hidden="true" /> : <Info size={20} aria-hidden="true" />}
      <span>{NOTICES[notice][lang]}</span>
      {onRetry && RETRY_NOTICES.has(notice) && (
        <button type="button" className="notice-retry" onClick={onRetry} data-testid="retry-listen">
          <RotateCcw size={16} aria-hidden="true" /> {t(lang, 'retry')}
        </button>
      )}
    </div>
  )
}

const SYMPTOM_LUCIDE: Partial<Record<SymptomId, typeof Thermometer>> = {
  fever: Thermometer,
  headache: Brain,
  cough: Wind,
  stomach_pain: Activity,
  vomiting: Droplets,
  chest_pain: HeartPulse,
  breathing: AlertCircle,
  injury: Bandage,
}

export function IconGrid({ lang, onTap, forceOpen }: { lang: Lang; onTap: (s: SymptomId) => void; forceOpen: boolean }) {
  const [open, setOpen] = useState(false)
  const shown = forceOpen || open
  return (
    <section className="grid-section" aria-label={t(lang, 'gridTitle')}>
      {!forceOpen && (
        <button type="button" className={`reveal-btn ${open ? 'open' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span>{open ? t(lang, 'hidePictures') : t(lang, 'showPictures')}</span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
      )}
      {forceOpen && (
        <p className="grid-title">{t(lang, 'gridTitle')}</p>
      )}
      {shown && (
        <div className="grid" data-testid="icon-grid">
          {GRID_SYMPTOMS.map((id, i) => {
            const IconComp = SYMPTOM_LUCIDE[id]
            const isDanger = id === 'chest_pain' || id === 'breathing'
            return (
              <button
                key={id}
                type="button"
                className={`grid-item ${isDanger ? 'grid-item-danger' : ''}`}
                style={{ animationDelay: `${i * 25}ms` }}
                onClick={() => onTap(id)}
              >
                <span className="grid-emoji" aria-hidden="true">
                  {IconComp ? <IconComp size={20} /> : SYMPTOM_BY_ID[id].icon}
                </span>
                <span className="grid-item-text">
                  <span className="grid-item-primary">{symptomLabel(id, lang)}</span>
                  <span className="grid-item-secondary">{symptomLabel(id, lang === 'te' ? 'en' : 'te')}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function SymptomChips({
  lang,
  symptoms,
  aiSymptoms = [],
  uncertainPain,
  onRemove,
}: {
  lang: Lang
  symptoms: readonly SymptomId[]
  /** Symptoms only the AI understood: tagged so the user can check them. */
  aiSymptoms?: readonly SymptomId[]
  uncertainPain: boolean
  onRemove: (s: SymptomId) => void
}) {
  return (
    <ul className="chips" aria-label={t(lang, 'sumSymptoms')}>
      {symptoms.map((id) => (
        <li key={id} className={aiSymptoms.includes(id) ? 'chip chip-ai' : 'chip'}>
          <span className="chip-emoji" aria-hidden="true">
            {SYMPTOM_BY_ID[id].icon}
          </span>
          <span>{symptomLabel(id, lang)}</span>
          {aiSymptoms.includes(id) && (
            <span className="chip-ai-tag" title={t(lang, 'aiChipTitle')} data-testid={`ai-chip-${id}`}>
              <Sparkles size={11} aria-hidden="true" /> {t(lang, 'aiChip')}
              <span className="sr-only">: {t(lang, 'aiChipTitle')}</span>
            </span>
          )}
          <button
            type="button"
            className="chip-remove"
            onClick={() => onRemove(id)}
            aria-label={`${t(lang, 'remove')}: ${symptomLabel(id, lang)}`}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </li>
      ))}
      {uncertainPain && <li className="chip chip-uncertain">❔ {t(lang, 'painUnclear')}</li>}
    </ul>
  )
}

const TIER_ICONS: Record<Tier, typeof Siren> = { emergency: Siren, urgent: Stethoscope, nonurgent: ShieldCheck }

/** Clean severity hero banner. Holds the screen heading so the result is announced once. */
export function TierHero({
  result,
  lang,
  onReadAloud,
  actions,
}: {
  result: TriageResult
  lang: Lang
  onReadAloud?: () => void
  actions?: ReactNode
}) {
  const tier = TIERS[result.tier]
  const Icon = TIER_ICONS[result.tier]
  const badgeKey =
    result.tier === 'emergency' ? 'badgeEmergency' : result.tier === 'urgent' ? 'badgeUrgent' : 'badgeNonUrgent'
  return (
    <section className={`tier tier-${result.tier}`} data-testid={`tier-${result.tier}`}>
      <div className="tier-main">
        <div className="tier-badge">
          <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>{t(lang, badgeKey)}</span>
        </div>
        <div className="tier-text">
          <ScreenTitle>{tier.title[lang]}</ScreenTitle>
          <p className="tier-message">{tier.message[lang]}</p>
        </div>
      </div>
      {(actions || onReadAloud) && (
        <div className="tier-actions">
          {actions}
          {onReadAloud && (
            <button type="button" className="tier-listen-btn" onClick={onReadAloud}>
              <Volume2 size={17} aria-hidden="true" />
              <span>{t(lang, 'listenNow')}</span>
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function WhyPanel({ result, lang }: { result: TriageResult; lang: Lang }) {
  return (
    <details className="why" data-testid="why">
      <summary>
        <span className="why-head">
          <Info size={18} aria-hidden="true" /> {t(lang, 'why')}
        </span>
        <ChevronDown className="why-chevron" size={18} aria-hidden="true" />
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
  ai: 'emergency',
}

export function DemoPanel({
  lang,
  open,
  onToggleLang,
  onPick,
  onStartRxDemo,
  onClose,
}: {
  lang: Lang
  open: boolean
  onToggleLang?: () => void
  onPick: (id: DemoId) => void
  onStartRxDemo: () => void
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
        <div className="demo-head">
          <div className="demo-head-left">
            <div className="demo-badge-row">
              <span className="demo-sim-pill">SIMULATED · నమూనా</span>
              {onToggleLang && (
                <div className="lang-switch lang-switch-sm" role="group" aria-label={t(lang, 'langSwitchLabel')}>
                  <button
                    type="button"
                    className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
                    aria-pressed={lang === 'en'}
                    onClick={() => lang !== 'en' && onToggleLang()}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    className={`lang-btn ${lang === 'te' ? 'active' : ''}`}
                    aria-pressed={lang === 'te'}
                    onClick={() => lang !== 'te' && onToggleLang()}
                  >
                    తె
                  </button>
                </div>
              )}
            </div>
            <h2 id="demo-title">
              <Clapperboard size={19} aria-hidden="true" /> {t(lang, 'demoTitle')}
            </h2>
            <p className="small">{t(lang, 'demoHint')}</p>
          </div>
          <button type="button" className="sv-icon-close" onClick={onClose} ref={closeRef} aria-label={t(lang, 'close')}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="demo-list">
          {DEMO_SCENARIOS.map((d, idx) => {
            const tier = DEMO_TIER[d.id]
            const Icon = TIER_ICONS[tier]
            return (
              <button
                key={d.id}
                type="button"
                className={`demo-item demo-${tier}`}
                onClick={() => onPick(d.id)}
                data-testid={`demo-${d.id}`}
              >
                <span className="demo-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="demo-body">
                  <span className="demo-item-top">
                    <span className={`demo-tier-tag demo-tier-${tier}`}>
                      {idx + 1}. {DEMO_LABELS[d.id][lang]}
                    </span>
                    <span className="demo-sim-label">SIMULATED</span>
                  </span>
                  <strong lang="te">“{d.transcript}”</strong>
                  <span className="subtitle" lang="en">
                    {d.subtitle}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="rx-demo-block">
          <div className="rx-demo-copy">
            <p className="rx-demo-tag">
              <WifiOff size={14} aria-hidden="true" /> OFFLINE · {t(lang, 'simulated')}
            </p>
            <h3 className="card-title">{t(lang, 'demoRxBtn')}</h3>
            <p className="small">{t(lang, 'demoRxSub')}</p>
          </div>
          <BigButton
            icon={<BookOpen size={17} />}
            label={t(lang, 'demoRxBtn')}
            variant="primary"
            onClick={onStartRxDemo}
            testId="demo-rx-story"
          />
        </div>
      </div>
    </div>
  )
}
