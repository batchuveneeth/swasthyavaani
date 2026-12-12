import { useMemo, useState, type ReactNode, type RefObject } from 'react'
import type { AiProvider } from '../ai/client'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Baby,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleHelp,
  HeartHandshake,
  HeartPulse,
  Hospital,
  House,
  Languages,
  ListChecks,
  Lock,
  MapPin,
  MessageCircleHeart,
  Mic,
  MicOff,
  MinusCircle,
  Navigation,
  Pencil,
  PersonStanding,
  RotateCcw,
  Send,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Stethoscope,
  Trash2,
  TriangleAlert,
  Undo2,
  User,
  Volume2,
} from 'lucide-react'
import { QUESTION_ORDER, type AnswerEvent, type FlowState, type QuestionId } from '../domain/flow'
import { parseTranscript } from '../domain/parser'
import { PAIN_LOCATIONS, SYMPTOM_BY_ID } from '../domain/symptoms'
import { triage } from '../domain/triage'
import type { Lang, Patient, SymptomId } from '../domain/types'
import {
  DURATION_LABELS,
  HOME_CARE,
  PATIENT_LABELS,
  PREP_ITEMS,
  QUESTIONS,
  SAMPLE_PHCS,
  SEVERITY_LABELS,
  TIERS,
  WARNING_SIGNS,
  YESNO_LABELS,
  readBack,
  symptomLabel,
  t,
} from '../i18n/strings'
import { VaaniIllustration } from './Artwork'
import {
  Assistant,
  BigButton,
  Call108,
  IconGrid,
  MicButton,
  ScreenTitle,
  SoundBars,
  SymptomChips,
  TierHero,
  Tile,
  WhyPanel,
  type Tone,
} from './components'

export interface VoiceProps {
  available: boolean
  listening: boolean
  speaking: boolean
  interim: string
  onMic: () => void
  onReadAloud?: () => void
}

const emoji = (e: string) => <span className="tile-emoji">{e}</span>

const LIVE_DEMO_PHRASES: { te: string; en: string }[] = [
  { te: 'రెండు రోజులుగా జ్వరం, తలనొప్పిగా ఉంది', en: 'Fever and headache for 2 days' },
  { te: 'వాంతులు, నీరసంగా ఉంది', en: 'Vomiting and feeling very weak' },
  { te: 'ఛాతీ నొప్పి, ఊపిరి ఆడట్లేదు', en: 'Chest pain and hard to breathe' },
  { te: 'జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు', en: 'Fever, but no chest pain' },
]

export function WelcomeScreen({
  lang,
  voice,
  onConsent,
  onOpenDemo,
  onStartCheck,
}: {
  lang: Lang
  voice: VoiceProps
  onConsent: (granted: boolean) => void
  onOpenDemo: () => void
  onStartCheck: () => void
}) {
  const [sampleIdx, setSampleIdx] = useState(0)
  const activePhrase = LIVE_DEMO_PHRASES[sampleIdx]!
  const liveParse = useMemo(() => parseTranscript(activePhrase[lang]), [activePhrase, lang])
  const liveTriage = useMemo(
    () => triage({ patient: 'self', symptoms: liveParse.symptoms, answers: { duration: liveParse.duration } }),
    [liveParse],
  )
  const liveTier = TIERS[liveTriage.tier]

  return (
    <section className="screen screen-welcome">
      {/* Crisp Purpose-First Hero */}
      <div className="welcome-hero surface-panel">
        <div className="welcome-hero-grid">
          <div className="welcome-hero-art">
            <VaaniIllustration speaking={voice.speaking} listening={voice.listening} />
          </div>
          <div className="welcome-hero-copy">
            <p className="welcome-badge">
              <Languages size={14} aria-hidden="true" /> {t(lang, 'voiceBadge')}
            </p>
            <ScreenTitle>{t(lang, 'greeting')}</ScreenTitle>
            <p className="welcome-hero-sub">{t(lang, 'welcomeHeroSub')}</p>

            {/* Scannable 3-Pathway Strip */}
            <div className="pathway-strip" aria-label={t(lang, 'valueTitle')}>
              <span className="pathway-pill emergency">
                {TIERS.emergency.icon} {TIERS.emergency.title[lang]} · 108
              </span>
              <span className="pathway-pill urgent">
                {TIERS.urgent.icon} {TIERS.urgent.title[lang]} · PHC
              </span>
              <span className="pathway-pill nonurgent">
                {TIERS.nonurgent.icon} {TIERS.nonurgent.title[lang]}
              </span>
            </div>

            {voice.speaking && <SoundBars />}
            <div className="welcome-cta-row">
              <BigButton icon={<Stethoscope size={19} />} label={t(lang, 'startCheck')} variant="primary" onClick={onStartCheck} testId="start-check" />
              <BigButton icon={<BookOpen size={18} />} label={t(lang, 'demoCta')} variant="secondary" onClick={onOpenDemo} testId="demo-cta" />
              {voice.onReadAloud && (
                <BigButton icon={<Volume2 size={18} />} label={t(lang, 'listenNow')} variant="ghost" onClick={voice.onReadAloud} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Engaging Interactive Live Telugu+English Triage Preview */}
      <section className="surface-panel live-preview-card" aria-label={lang === 'te' ? 'ఉదాహరణ ప్రయత్నించండి' : 'Try a live voice example'}>
        <div className="live-preview-head">
          <span className="with-icon-center strong">
            <Sparkles size={17} aria-hidden="true" />
            {lang === 'te' ? 'మాటలో ఎలా పనిచేస్తుందో నొక్కి చూడండి' : 'Tap a spoken phrase to see Vaani think'}
          </span>
          <span className="sim-pill-sm">LIVE DEMO</span>
        </div>

        <div className="phrase-pills" role="tablist" aria-label="Sample spoken phrases">
          {LIVE_DEMO_PHRASES.map((p, idx) => (
            <button
              key={p.en}
              type="button"
              role="tab"
              aria-selected={idx === sampleIdx}
              className={`phrase-pill ${idx === sampleIdx ? 'active' : ''}`}
              onClick={() => setSampleIdx(idx)}
            >
              “{p[lang]}”
            </button>
          ))}
        </div>

        <div className={`live-preview-result tier-preview-${liveTriage.tier}`}>
          <div className="live-preview-detected">
            <span className="small strong">{t(lang, 'detectedLabel')}</span>
            <div className="live-mini-chips">
              {liveParse.symptoms.map((s) => (
                <span key={s} className="live-mini-chip">
                  {SYMPTOM_BY_ID[s].icon} {symptomLabel(s, lang)}
                </span>
              ))}
              {liveParse.duration && (
                <span className="live-mini-chip neutral">
                  <CalendarDays size={13} aria-hidden="true" /> {DURATION_LABELS[liveParse.duration][lang]}
                </span>
              )}
              {liveParse.negated.map((n) => (
                <span key={n} className="live-mini-chip negated">
                  <MinusCircle size={13} aria-hidden="true" /> {symptomLabel(n, lang)}
                </span>
              ))}
            </div>
          </div>

          <div className="live-preview-outcome">
            <span className="live-outcome-badge">
              {liveTier.icon} {liveTier.next[lang]}
            </span>
          </div>
        </div>
      </section>

      {/* Compact Single-Band Privacy Consent */}
      <section id="privacy-consent" className="consent-bar" aria-label={t(lang, 'privacyHeading')}>
        <div className="consent-bar-copy">
          <p className="strong with-icon-center">
            <Lock size={16} aria-hidden="true" /> {t(lang, 'consent')}
          </p>
          <p className="small">
            <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />
            {t(lang, 'consentNote')}
          </p>
        </div>
        <div className="consent-bar-actions">
          <button type="button" className="consent-pill consent-pill-yes" onClick={() => onConsent(true)} data-testid="consent-yes">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{t(lang, 'consentYes')}</span>
          </button>
          <button type="button" className="consent-pill" onClick={() => onConsent(false)} data-testid="consent-no">
            <ShieldOff size={18} aria-hidden="true" />
            <span>{t(lang, 'consentNo')}</span>
          </button>
        </div>
      </section>
    </section>
  )
}

const PATIENT_ICONS: Record<Patient, typeof User> = {
  self: User,
  child: Baby,
  elderly: HeartHandshake,
  pregnant: HeartPulse,
}

const PATIENT_DESCS: Record<Patient, 'whoMeDesc' | 'whoChildDesc' | 'whoElderDesc' | 'whoPregDesc'> = {
  self: 'whoMeDesc',
  child: 'whoChildDesc',
  elderly: 'whoElderDesc',
  pregnant: 'whoPregDesc',
}

export function WhoScreen({
  lang,
  voice,
  onPatient,
  onSubmitText,
}: {
  lang: Lang
  voice: VoiceProps
  onPatient: (p: Patient) => void
  onSubmitText?: (text: string) => void
}) {
  const [typedWho, setTypedWho] = useState('')

  return (
    <section className="screen">
      <Assistant
        title={t(lang, 'whoQ')}
        speaking={voice.speaking}
        listening={voice.listening}
        onReadAloud={voice.onReadAloud}
        readAloudLabel={t(lang, 'listenNow')}
      >
        <p className="bubble-sub">{t(lang, 'whoSub')}</p>
      </Assistant>

      <div className="tile-grid">
        {(Object.keys(PATIENT_LABELS) as Patient[]).map((p) => {
          const IconComp = PATIENT_ICONS[p]
          return (
            <Tile
              key={p}
              icon={<IconComp size={24} />}
              tone="primary"
              label={PATIENT_LABELS[p][lang]}
              sublabel={t(lang, PATIENT_DESCS[p])}
              onClick={() => onPatient(p)}
              testId={`patient-${p}`}
            />
          )
        })}
      </div>

      {onSubmitText && (
        <div className="who-text-row">
          <label htmlFor="who-text-input" className="sr-only">
            {t(lang, 'whoTextPlaceholder')}
          </label>
          <input
            id="who-text-input"
            type="text"
            className="sv-input"
            value={typedWho}
            placeholder={t(lang, 'whoTextPlaceholder')}
            onChange={(e) => setTypedWho(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && typedWho.trim() && onSubmitText(typedWho)}
          />
          <BigButton
            icon={<Send size={17} />}
            label={t(lang, 'send')}
            variant="secondary"
            onClick={() => typedWho.trim() && onSubmitText(typedWho)}
          />
        </div>
      )}
    </section>
  )
}

export function DescribeScreen({
  lang,
  voice,
  draft,
  showGrid,
  aiOn = false,
  aiProvider = 'unknown',
  textareaRef,
  onDraftChange,
  onSubmit,
  onKeyboard,
  onTypingStart,
  onTapSymptom,
}: {
  lang: Lang
  voice: VoiceProps
  draft: string
  showGrid: boolean
  /** AI understanding is on: tell the user their words go to the AI service. */
  aiOn?: boolean
  aiProvider?: AiProvider
  textareaRef: RefObject<HTMLTextAreaElement | null>
  onDraftChange: (text: string) => void
  onSubmit: () => void
  onKeyboard: () => void
  /** Typing stops listening, so speech never overwrites what the user types. */
  onTypingStart: () => void
  onTapSymptom: (s: SymptomId) => void
}) {
  const shown = voice.listening && voice.interim ? voice.interim : draft
  const liveParsed = useMemo(() => parseTranscript(shown), [shown])
  const hasLiveMatches = liveParsed.symptoms.length > 0 || liveParsed.negated.length > 0

  return (
    <section className="screen">
      <Assistant
        title={t(lang, 'describeQ')}
        speaking={voice.speaking}
        listening={voice.listening}
        onReadAloud={voice.onReadAloud}
        readAloudLabel={t(lang, 'listenNow')}
      >
        <p className="bubble-sub">{t(lang, 'describeSub')}</p>
      </Assistant>
      {aiOn && (
        <p className="ai-note" data-testid="ai-note">
          <Sparkles size={16} aria-hidden="true" /> {t(lang, `aiNote_${aiProvider}`)}
        </p>
      )}

      <div className={`surface-panel describe-console ${voice.available ? 'describe-console-with-mic' : ''}`}>
        {voice.available && (
          <div className="describe-mic-pane">
            <MicButton lang={lang} listening={voice.listening} onClick={voice.onMic} giant />
            <p className="small center">{t(lang, 'micHintStop')}</p>
          </div>
        )}

        <div className="type-card">
          <div className="describe-transcript-head">
            <span className="live-words-pill">
              <AudioLines size={14} aria-hidden="true" /> {t(lang, 'liveWordsBadge')}
            </span>
            <button type="button" className="link-btn-sm" onClick={onKeyboard}>
              <Pencil size={14} aria-hidden="true" /> {t(lang, 'editText')}
            </button>
          </div>
          <label className="type-label sr-only" htmlFor="transcript">
            {voice.available ? t(lang, 'orType') : t(lang, 'transcriptLabel')}
          </label>
          <textarea
            id="transcript"
            ref={textareaRef}
            className="transcript"
            lang={lang}
            rows={3}
            value={shown}
            placeholder={t(lang, 'transcriptPlaceholder')}
            onChange={(e) => onDraftChange(e.target.value)}
            onFocus={onTypingStart}
            onClick={onKeyboard}
            data-testid="transcript"
          />

          {/* Real-time Telugu+English Symptom Detection Feedback */}
          {hasLiveMatches ? (
            <div className="live-mini-chips" aria-live="polite">
              {liveParsed.symptoms.map((s) => (
                <span key={s} className="live-mini-chip">
                  {SYMPTOM_BY_ID[s].icon} {symptomLabel(s, lang)}
                </span>
              ))}
              {liveParsed.negated.map((n) => (
                <span key={n} className="live-mini-chip negated">
                  <MinusCircle size={13} aria-hidden="true" /> {symptomLabel(n, lang)}
                </span>
              ))}
            </div>
          ) : (
            <div className="quick-say-row">
              {LIVE_DEMO_PHRASES.slice(0, 3).map((p) => (
                <button
                  key={p.en}
                  type="button"
                  className="demo-chip"
                  onClick={() => {
                    onTypingStart()
                    onDraftChange(p[lang])
                  }}
                >
                  “{p[lang]}”
                </button>
              ))}
            </div>
          )}

          <div className="describe-footer-row">
            <p className="small">
              {!voice.available && <MicOff size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />}
              {voice.available ? t(lang, 'transcriptNote') : t(lang, 'describeHint')}
            </p>
            <BigButton icon={<ArrowRight size={19} />} label={t(lang, 'continue')} variant="primary" onClick={onSubmit} testId="submit-transcript" />
          </div>
        </div>
      </div>

      <IconGrid lang={lang} onTap={onTapSymptom} forceOpen={showGrid} />
    </section>
  )
}

export function ConfirmScreen({
  lang,
  voice,
  state,
  onConfirm,
  onRemove,
  onSayAgain,
  onEdit,
}: {
  lang: Lang
  voice: VoiceProps
  state: FlowState
  onConfirm: (ok: boolean) => void
  onRemove: (s: SymptomId) => void
  onSayAgain: () => void
  onEdit: () => void
}) {
  return (
    <section className="screen">
      <Assistant
        title={t(lang, 'confirmQ')}
        speaking={voice.speaking}
        listening={voice.listening}
        onReadAloud={voice.onReadAloud}
        readAloudLabel={t(lang, 'listenNow')}
      >
        <p className="bubble-sub">{t(lang, 'confirmSub')}</p>
      </Assistant>

      <div className="confirm-quote-block">
        <p className="readback" data-testid="readback">
          “{readBack(state.symptoms, state.uncertainPain, state.answers.duration, lang)}”
        </p>

        <div className="confirm-chip-section">
          <span className="confirm-chip-label">{t(lang, 'detectedLabel')}</span>
          <SymptomChips lang={lang} symptoms={state.symptoms} aiSymptoms={state.aiSymptoms} uncertainPain={state.uncertainPain} onRemove={onRemove} />
          {state.answers.duration && state.answers.duration !== 'unknown' && (
            <p className="duration-pill">
              <CalendarDays size={15} aria-hidden="true" /> {DURATION_LABELS[state.answers.duration][lang]}
            </p>
          )}
        </div>

        {state.negated.length > 0 && (
          <div className="confirm-chip-section" data-testid="negated">
            <span className="confirm-chip-label">{t(lang, 'negatedLabel')}</span>
            <ul className="negated-chips">
              {state.negated.map((s) => (
                <li key={s} className="negated-chip">
                  <MinusCircle size={14} aria-hidden="true" /> {symptomLabel(s, lang)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="tile-row">
        <Tile
          icon={<CheckCircle2 size={24} />}
          tone="good"
          label={t(lang, 'yes')}
          sublabel={t(lang, 'yesDesc')}
          onClick={() => onConfirm(true)}
          testId="confirm-yes"
        />
        <Tile
          icon={<RotateCcw size={24} />}
          tone="neutral"
          label={t(lang, 'no')}
          sublabel={t(lang, 'noDesc')}
          onClick={() => onConfirm(false)}
          testId="confirm-no"
        />
      </div>

      <div className="link-row">
        <button type="button" className="link-btn" onClick={onSayAgain}>
          <Mic size={16} aria-hidden="true" /> {t(lang, 'sayAgain')}
        </button>
        <button type="button" className="link-btn" onClick={onEdit}>
          <Pencil size={16} aria-hidden="true" /> {t(lang, 'editText')}
        </button>
      </div>
    </section>
  )
}

const PAIN_LUCIDE: Record<string, typeof Brain> = {
  headache: Brain,
  stomach_pain: Activity,
  chest_pain: HeartPulse,
  body_pain: PersonStanding,
}

export function ClarifyScreen({ lang, voice, onClarify }: { lang: Lang; voice: VoiceProps; onClarify: (s: SymptomId | null) => void }) {
  return (
    <section className="screen">
      <div className="elder-badge">
        <HeartHandshake size={15} aria-hidden="true" />
        <span>{t(lang, 'elderBadge')}</span>
      </div>
      <Assistant
        title={t(lang, 'clarifyQ')}
        speaking={voice.speaking}
        listening={voice.listening}
        onReadAloud={voice.onReadAloud}
        readAloudLabel={t(lang, 'listenNow')}
      >
        <p className="bubble-sub">{t(lang, 'clarifySub')}</p>
      </Assistant>
      <div className="tile-grid tile-grid-clarify">
        {PAIN_LOCATIONS.map((id) => {
          const IconComp = PAIN_LUCIDE[id]
          return (
            <Tile
              key={id}
              icon={IconComp ? <IconComp size={24} /> : emoji(SYMPTOM_BY_ID[id].icon)}
              tone={id === 'chest_pain' ? 'danger' : 'primary'}
              label={symptomLabel(id, lang)}
              sublabel={symptomLabel(id, lang === 'te' ? 'en' : 'te')}
              onClick={() => onClarify(id)}
              testId={`clarify-${id}`}
            />
          )
        })}
        <Tile
          icon={<MapPin size={24} />}
          tone="neutral"
          label={t(lang, 'clarifyOther')}
          sublabel={lang === 'te' ? 'Somewhere else' : 'వేరే చోట'}
          onClick={() => onClarify(null)}
        />
      </div>
      <p className="small">{t(lang, 'chestReassure')}</p>
    </section>
  )
}

interface Option {
  key: string
  icon: ReactNode
  tone: Tone
  label: string
  event: AnswerEvent
}

function answerOptions(question: QuestionId, lang: Lang): Option[] {
  switch (question) {
    case 'breathing':
    case 'chestOrDizzy':
      return [
        { key: 'yes', icon: <TriangleAlert size={24} />, tone: 'danger', label: YESNO_LABELS.yes[lang], event: { type: 'ANSWER', question, value: 'yes' } },
        { key: 'no', icon: <Check size={24} strokeWidth={2.5} />, tone: 'good', label: YESNO_LABELS.no[lang], event: { type: 'ANSWER', question, value: 'no' } },
        { key: 'unknown', icon: <CircleHelp size={24} />, tone: 'neutral', label: YESNO_LABELS.unknown[lang], event: { type: 'ANSWER', question, value: 'unknown' } },
      ]
    case 'duration':
      return (
        [
          ['today', 'good'],
          ['days2to3', 'mid'],
          ['over3', 'warn'],
          ['unknown', 'neutral'],
        ] as const
      ).map(([v, tone]) => ({
        key: v,
        icon: v === 'unknown' ? <CircleHelp size={24} /> : <CalendarDays size={24} />,
        tone,
        label: DURATION_LABELS[v][lang],
        event: { type: 'ANSWER', question: 'duration', value: v },
      }))
    case 'severity':
      return (
        [
          ['mild', 'good', '🙂'],
          ['moderate', 'mid', '😐'],
          ['severe', 'danger', '😣'],
          ['unknown', 'neutral', '🤔'],
        ] as const
      ).map(([v, tone, face]) => ({
        key: v,
        icon: emoji(face),
        tone,
        label: SEVERITY_LABELS[v][lang],
        event: { type: 'ANSWER', question: 'severity', value: v },
      }))
  }
}

export function FollowupScreen({
  lang,
  voice,
  question,
  answers = {},
  onAnswer,
  onPrev,
}: {
  lang: Lang
  voice: VoiceProps
  question: QuestionId
  answers?: FlowState['answers']
  onAnswer: (e: AnswerEvent) => void
  onPrev?: () => void
}) {
  const n = QUESTION_ORDER.indexOf(question) + 1
  const options = answerOptions(question, lang)
  return (
    <section className="screen">
      <div className="followup-top">
        <p className="progress-pill">{t(lang, 'progress', { n, total: QUESTION_ORDER.length })}</p>
        {onPrev && n > 1 && (
          <button type="button" className="link-btn-sm" onClick={onPrev}>
            <ArrowLeft size={16} aria-hidden="true" /> {t(lang, 'prevQuestion')}
          </button>
        )}
      </div>

      <Assistant
        title={QUESTIONS[question][lang]}
        speaking={voice.speaking}
        listening={voice.listening}
        onReadAloud={voice.onReadAloud}
        readAloudLabel={t(lang, 'listenNow')}
      >
        <p className="bubble-sub">{t(lang, 'followupSub')}</p>
      </Assistant>

      <div className={options.length === 3 ? 'tile-grid tile-grid-3' : 'tile-grid'}>
        {options.map((o) => (
          <Tile key={o.key} icon={o.icon} tone={o.tone} label={o.label} onClick={() => onAnswer(o.event)} testId={`answer-${question}-${o.key}`} />
        ))}
      </div>

      <div className="followup-rail" aria-label={t(lang, 'previewHeading')}>
        {QUESTION_ORDER.map((qid, i) => {
          const ans = answers[qid]
          const isCurrent = qid === question
          return (
            <div key={qid} className={`followup-rail-step ${isCurrent ? 'current' : ans ? 'done' : ''}`}>
              <span className="font-mono">{i + 1}</span>
              <span className="followup-rail-label">{QUESTIONS[qid][lang]}</span>
              {ans && <CheckCircle2 size={14} aria-hidden="true" />}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** AI-written explanation of the result: advisory only, shown next to the fixed "why" text. */
export type ExplanationView = { kind: 'none' } | { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; text: string }

function ExplanationCard({ lang, view, canListen, onListen }: { lang: Lang; view: ExplanationView; canListen: boolean; onListen: (text: string) => void }) {
  if (view.kind === 'none') return null
  return (
    <section className="surface-panel explain-card" aria-labelledby="explain-title" aria-busy={view.kind === 'loading'} data-testid="explanation">
      <h3 id="explain-title" className="card-title with-icon">
        <Sparkles size={20} aria-hidden="true" /> {t(lang, 'explainTitle')} <span className="tag tag-ai">{t(lang, 'aiChip')}</span>
      </h3>
      {view.kind === 'loading' && <p className="explain-loading">{t(lang, 'explainLoading')}</p>}
      {view.kind === 'unavailable' && (
        <p className="explain-unavailable" role="status">
          {t(lang, 'explainUnavailable')}
        </p>
      )}
      {view.kind === 'ready' && (
        <>
          <p className="explain-text" lang={lang} data-testid="explanation-text">
            {view.text}
          </p>
          {canListen && (
            <button type="button" className="link-btn" onClick={() => onListen(view.text)}>
              <Volume2 size={18} aria-hidden="true" /> {t(lang, 'explainListen')}
            </button>
          )}
        </>
      )}
      <p className="explain-note">{t(lang, 'explainNote')}</p>
    </section>
  )
}

export function ResultScreen({
  lang,
  state,
  canReplay,
  canDelete,
  explanation = { kind: 'none' },
  onHearExplanation,
  onReplay,
  onRestart,
  onDelete,
  onMisheard,
}: {
  lang: Lang
  state: FlowState
  canReplay: boolean
  canDelete: boolean
  explanation?: ExplanationView
  onHearExplanation?: (text: string) => void
  onReplay: () => void
  onRestart: () => void
  onDelete: () => void
  onMisheard: () => void
}) {
  const [phcFilter, setPhcFilter] = useState('')
  const [selectedPhc, setSelectedPhc] = useState<string | null>(null)
  const result = state.result
  if (!result) return null
  const tier = TIERS[result.tier]
  const durationLabel = state.answers.duration ? DURATION_LABELS[state.answers.duration][lang] : t(lang, 'notAsked')
  const severityLabel = state.answers.severity ? SEVERITY_LABELS[state.answers.severity][lang] : t(lang, 'notAsked')

  const filteredPhcs = SAMPLE_PHCS.filter((p) => {
    if (!phcFilter.trim()) return true
    const q = phcFilter.toLowerCase()
    return p.en.toLowerCase().includes(q) || p.te.toLowerCase().includes(q)
  })

  return (
    <section className="screen">
      <TierHero
        result={result}
        lang={lang}
        onReadAloud={canReplay ? onReplay : undefined}
        actions={
          result.tier === 'emergency' ? (
            <>
              <Call108 lang={lang} size="big" />
              {state.symptoms.includes('self_harm') && (
                <a className="call108 call108-normal tele-manas" href="tel:14416" data-testid="tele-manas">
                  <MessageCircleHeart size={19} aria-hidden="true" /> {t(lang, 'teleManas')}
                </a>
              )}
            </>
          ) : result.tier === 'urgent' ? (
            <button
              type="button"
              className="big-btn urgent-solid"
              onClick={() => document.getElementById('nearby-phcs')?.scrollIntoView({ behavior: 'smooth' })}
            >
              <MapPin size={19} aria-hidden="true" />
              <span>{t(lang, 'phcTitle')}</span>
            </button>
          ) : null
        }
      />

      <ExplanationCard lang={lang} view={explanation} canListen={canReplay && !!onHearExplanation} onListen={(text) => onHearExplanation?.(text)} />

      {result.tier === 'emergency' && state.emergencyFromTranscript && (
        <div className="correction-strip">
          <p className="small">{t(lang, 'misheardPrompt')}</p>
          <BigButton icon={<Undo2 size={17} />} label={t(lang, 'misheard')} variant="ghost" onClick={onMisheard} />
        </div>
      )}

      {result.tier === 'urgent' && (
        <section id="nearby-phcs" className="surface-panel phc-card" aria-label={t(lang, 'phcTitle')}>
          <div className="phc-head">
            <div>
              <h3 className="card-title with-icon">
                <Hospital size={19} aria-hidden="true" /> {t(lang, 'phcTitle')}
              </h3>
              <p className="small">{tier.next[lang]}</p>
            </div>
            <span className="sim-pill">SIMULATED</span>
          </div>
          <input
            type="search"
            className="sv-input"
            value={phcFilter}
            placeholder={t(lang, 'phcSearchPlaceholder')}
            aria-label={t(lang, 'phcSearchPlaceholder')}
            onChange={(e) => setPhcFilter(e.target.value)}
          />
          <ul className="place-list">
            {(filteredPhcs.length ? filteredPhcs : SAMPLE_PHCS).map((p) => {
              const active = selectedPhc === p.en
              return (
                <li key={p.en} className="place-row">
                  <div className="place-info">
                    <span className="sim-pill-sm">SIMULATED</span>
                    <span className="place-name">{p[lang]}</span>
                  </div>
                  <button type="button" className={`pill-btn ${active ? 'pill-primary' : ''}`} onClick={() => setSelectedPhc(active ? null : p.en)}>
                    <Navigation size={15} aria-hidden="true" /> {t(lang, 'directions')}
                  </button>
                  {active && <p className="place-sim-note small">{t(lang, 'directionsSimulated')}</p>}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* Clean typographic two-column guidance section (no nested card borders) */}
      <div className="result-two-col guidance-split">
        {result.tier === 'nonurgent' && (
          <div className="guidance-col guidance-col-nonurgent">
            <h3 className="card-title with-icon">
              <House size={19} aria-hidden="true" /> {t(lang, 'homeCareTitle')}
            </h3>
            <ul className="care-list">
              {HOME_CARE.map((h) => (
                <li key={h.en}>
                  <CheckCircle2 size={17} aria-hidden="true" /> {h[lang]}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className={`guidance-col ${result.tier === 'emergency' ? 'guidance-col-emergency' : 'guidance-col-urgent'}`}>
          <h3 className="card-title with-icon">
            <TriangleAlert size={19} aria-hidden="true" /> {t(lang, 'warningTitle')}
          </h3>
          <ul className="list">
            {(result.tier === 'emergency' ? WARNING_SIGNS.slice(0, 4) : WARNING_SIGNS).map((w) => (
              <li key={w.en}>{w[lang]}</li>
            ))}
          </ul>
        </div>

        <div className="guidance-col guidance-col-primary">
          <h3 className="card-title with-icon">
            <ListChecks size={19} aria-hidden="true" /> {t(lang, 'prepTitle')}
          </h3>
          <ul className="list prep-list">
            {PREP_ITEMS.map((item) => (
              <li key={item.en}>{item[lang]}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Grouped summary & expandable reasoning */}
      <div className="surface-panel result-summary-group">
        <section className="summary" aria-labelledby="summary-title" data-testid="summary">
          <h3 id="summary-title" className="card-title">
            {t(lang, 'summary')}
          </h3>
          <dl>
            <dt>{t(lang, 'sumPatient')}</dt>
            <dd>{state.patient ? `${PATIENT_LABELS[state.patient].icon} ${PATIENT_LABELS[state.patient][lang]}` : t(lang, 'notAsked')}</dd>
            <dt>{t(lang, 'sumSymptoms')}</dt>
            <dd>{state.symptoms.map((s) => `${SYMPTOM_BY_ID[s].icon} ${symptomLabel(s, lang)}`).join(', ')}</dd>
            <dt>{t(lang, 'sumDuration')}</dt>
            <dd>{durationLabel}</dd>
            <dt>{t(lang, 'sumSeverity')}</dt>
            <dd>{severityLabel}</dd>
            <dt>{t(lang, 'sumNext')}</dt>
            <dd className="strong">{tier.next[lang]}</dd>
          </dl>
        </section>

        <WhyPanel result={result} lang={lang} />
      </div>

      {/* Borderless footer actions + disclaimer */}
      <div className="result-footer-bar">
        <div className="result-disclaimer-wrap">
          <ShieldCheck size={20} className="result-disclaimer-icon" aria-hidden="true" />
          <div>
            <p className="disclaimer" data-testid="disclaimer">
              {t(lang, 'disclaimer')}
            </p>
            <p className="small">{t(lang, 'simulatedRules')}</p>
          </div>
        </div>
        <div className="btn-row">
          {canReplay && <BigButton icon={<Volume2 size={18} />} label={t(lang, 'replay')} onClick={onReplay} />}
          <BigButton icon={<RotateCcw size={18} />} label={t(lang, 'restart')} variant="primary" onClick={onRestart} testId="restart" />
          {canDelete && <BigButton icon={<Trash2 size={18} />} label={t(lang, 'deleteData')} variant="danger" onClick={onDelete} testId="delete-data" />}
        </div>
      </div>
    </section>
  )
}
