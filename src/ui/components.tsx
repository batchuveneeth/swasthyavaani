import { useEffect, useRef, type ReactNode } from 'react'
import { DEMO_SCENARIOS } from '../domain/demo'
import type { NoticeId } from '../domain/flow'
import { GRID_SYMPTOMS, SYMPTOM_BY_ID } from '../domain/symptoms'
import type { DemoId, Lang, SymptomId, TriageResult } from '../domain/types'
import { DEMO_LABELS, NOTICES, TIERS, reasonText, symptomLabel, t } from '../i18n/strings'

export function Call108({ lang, size = 'normal' }: { lang: Lang; size?: 'compact' | 'normal' | 'big' }) {
  return (
    <a className={`call108 call108-${size}`} href="tel:108" aria-label={t(lang, 'call108')}>
      <span aria-hidden="true">📞</span> {size === 'compact' ? '108' : t(lang, 'call108')}
    </a>
  )
}

export function Header({ lang, onToggleLang, onOpenDemo }: { lang: Lang; onToggleLang: () => void; onOpenDemo: () => void }) {
  return (
    <header className="header">
      <p className="banner" role="note">
        <span>{t(lang, 'banner')}</span> <span className="tag">{t(lang, 'simulated')}</span>
      </p>
      <div className="header-row">
        <h1 className="brand">
          <span lang="te">స్వాస్థ్యవాణి</span>
          {lang === 'en' && <span className="brand-en"> · SwasthyaVaani</span>}
        </h1>
        <div className="header-actions">
          <button type="button" className="chip-btn" onClick={onToggleLang} aria-label={t(lang, 'langSwitchLabel')}>
            {t(lang, 'langSwitch')}
          </button>
          <button type="button" className="chip-btn" onClick={onOpenDemo}>
            <span aria-hidden="true">🎬</span> {t(lang, 'demo')}
          </button>
          <Call108 lang={lang} size="compact" />
        </div>
      </div>
    </header>
  )
}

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

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

export function BigButton({
  icon,
  label,
  onClick,
  variant = 'secondary',
  testId,
}: {
  icon?: string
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

export function MicButton({ lang, listening, onClick }: { lang: Lang; listening: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`mic ${listening ? 'listening' : ''}`}
      aria-pressed={listening}
      onClick={onClick}
      data-testid="mic"
    >
      <span className="mic-icon" aria-hidden="true">
        🎤
      </span>
      <span className="mic-label">{listening ? t(lang, 'micListening') : t(lang, 'micSpeak')}</span>
    </button>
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
          {t(lang, 'heard')} <span lang={lang}>{interim}</span>
        </p>
      )}
    </div>
  )
}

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

export function Notice({ notice, lang }: { notice: NoticeId | null; lang: Lang }) {
  if (!notice) return null
  const isError = ERROR_NOTICES.has(notice)
  return (
    <p className={`notice ${isError ? 'notice-error' : 'notice-info'}`} role={isError ? 'alert' : 'status'} data-testid="notice">
      <span aria-hidden="true">{isError ? '⚠️' : 'ℹ️'}</span> {NOTICES[notice][lang]}
    </p>
  )
}

export function IconGrid({ lang, onTap }: { lang: Lang; onTap: (s: SymptomId) => void }) {
  return (
    <section className="grid-section" aria-label={t(lang, 'gridTitle')}>
      <p className="grid-title">{t(lang, 'gridTitle')}</p>
      <div className="grid" data-testid="icon-grid">
        {GRID_SYMPTOMS.map((id) => (
          <button key={id} type="button" className="grid-item" onClick={() => onTap(id)}>
            <span className="icon" aria-hidden="true">
              {SYMPTOM_BY_ID[id].icon}
            </span>
            <span>{symptomLabel(id, lang)}</span>
          </button>
        ))}
      </div>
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
      {symptoms.map((id) => (
        <li key={id} className="chip">
          <span aria-hidden="true">{SYMPTOM_BY_ID[id].icon}</span> {symptomLabel(id, lang)}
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

export function TierCard({ result, lang }: { result: TriageResult; lang: Lang }) {
  const tier = TIERS[result.tier]
  return (
    <section className={`tier tier-${result.tier}`} data-testid={`tier-${result.tier}`}>
      {/* No aria-live: the focused screen heading already announces the result */}
      <p className="tier-title">
        <span className="tier-icon" aria-hidden="true">
          {tier.icon}
        </span>{' '}
        {tier.title[lang]}
      </p>
      <p className="tier-message">{tier.message[lang]}</p>
    </section>
  )
}

export function WhyPanel({ result, lang }: { result: TriageResult; lang: Lang }) {
  return (
    <details className="why" data-testid="why">
      <summary>{t(lang, 'why')}</summary>
      <ul>
        {result.reasons.map((r) => (
          <li key={`${r.id}-${r.symptom ?? ''}`}>{reasonText(r, lang)}</li>
        ))}
      </ul>
      <p className="small">{t(lang, 'simulatedRules')}</p>
    </details>
  )
}

export function DemoPanel({
  lang,
  open,
  onPick,
  onClose,
}: {
  lang: Lang
  open: boolean
  onPick: (id: DemoId) => void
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
          <h2 id="demo-title">{t(lang, 'demoTitle')}</h2>
          <button type="button" className="chip-btn" onClick={onClose} ref={closeRef}>
            {t(lang, 'close')}
          </button>
        </div>
        <p className="small">{t(lang, 'demoHint')}</p>
        {DEMO_SCENARIOS.map((d) => (
          <button key={d.id} type="button" className="demo-item" onClick={() => onPick(d.id)} data-testid={`demo-${d.id}`}>
            <strong>{DEMO_LABELS[d.id][lang]}</strong>
            <span lang="te">“{d.transcript}”</span>
            <span className="subtitle" lang="en">
              {d.subtitle}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
