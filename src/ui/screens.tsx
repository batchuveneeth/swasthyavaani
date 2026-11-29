import type { ReactNode, RefObject } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleHelp,
  Clapperboard,
  Hospital,
  House,
  ListChecks,
  MessageCircleHeart,
  Mic,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  Timer,
  Trash2,
  TriangleAlert,
  Undo2,
  Volume2,
  X,
} from 'lucide-react'
import { QUESTION_ORDER, type AnswerEvent, type FlowState, type QuestionId } from '../domain/flow'
import { PAIN_LOCATIONS, SYMPTOM_BY_ID } from '../domain/symptoms'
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
import { Assistant, BigButton, Call108, IconGrid, MicButton, SymptomChips, TierHero, Tile, VoiceBar, WhyPanel, type Tone } from './components'

export interface VoiceProps {
  available: boolean
  listening: boolean
  speaking: boolean
  interim: string
  onMic: () => void
}

const emoji = (e: string) => <span className="tile-emoji">{e}</span>

export function WelcomeScreen({
  lang,
  voice,
  onConsent,
  onOpenDemo,
}: {
  lang: Lang
  voice: VoiceProps
  onConsent: (granted: boolean) => void
  onOpenDemo: () => void
}) {
  const how = [
    { icon: <Mic size={22} />, label: t(lang, 'how1') },
    { icon: <ListChecks size={22} />, label: t(lang, 'how2') },
    { icon: <Stethoscope size={22} />, label: t(lang, 'how3') },
  ]
  const value = [
    { icon: <Mic size={22} />, label: t(lang, 'value1') },
    { icon: <Timer size={22} />, label: t(lang, 'value2') },
    { icon: <ShieldCheck size={22} />, label: t(lang, 'value3') },
  ]
  return (
    <section className="screen">
      <Assistant hero title={t(lang, 'greeting')} speaking={voice.speaking} listening={voice.listening} />
      <div className="card value-card">
        <h3 className="card-title">{t(lang, 'valueTitle')}</h3>
        <ul className="value-list">
          {value.map((v) => (
            <li key={v.label}>
              <span className="value-icon" aria-hidden="true">
                {v.icon}
              </span>
              <span>{v.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="demo-cta">
        <BigButton icon={<Clapperboard size={22} />} label={t(lang, 'demoCta')} variant="primary" onClick={onOpenDemo} testId="demo-cta" />
        <p className="small">{t(lang, 'demoCtaNote')}</p>
      </div>
      <ol className="how" aria-label={t(lang, 'howTitle')}>
        {how.map((h, i) => (
          <li key={h.label}>
            <span className="how-icon" aria-hidden="true">
              {h.icon}
            </span>
            <span className="how-num">{i + 1}</span>
            <span className="how-label">{h.label}</span>
          </li>
        ))}
      </ol>
      <div className="card consent-card">
        <p className="lead">{t(lang, 'consent')}</p>
        <p className="small with-icon">
          <ShieldCheck size={18} aria-hidden="true" /> {t(lang, 'consentNote')}
        </p>
        <div className="tile-row">
          <Tile icon={<Check size={28} strokeWidth={3} />} tone="good" label={t(lang, 'consentYes')} onClick={() => onConsent(true)} testId="consent-yes" />
          <Tile icon={<X size={28} strokeWidth={3} />} tone="neutral" label={t(lang, 'consentNo')} onClick={() => onConsent(false)} testId="consent-no" />
        </div>
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

export function WhoScreen({ lang, voice, onPatient }: { lang: Lang; voice: VoiceProps; onPatient: (p: Patient) => void }) {
  return (
    <section className="screen">
      <Assistant title={t(lang, 'whoQ')} speaking={voice.speaking} listening={voice.listening} />
      <div className="tile-grid">
        {(Object.keys(PATIENT_LABELS) as Patient[]).map((p) => (
          <Tile key={p} icon={emoji(PATIENT_LABELS[p].icon)} tone="primary" label={PATIENT_LABELS[p][lang]} onClick={() => onPatient(p)} testId={`patient-${p}`} />
        ))}
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

export function DescribeScreen({
  lang,
  voice,
  draft,
  showGrid,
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
  textareaRef: RefObject<HTMLTextAreaElement | null>
  onDraftChange: (text: string) => void
  onSubmit: () => void
  onKeyboard: () => void
  /** Typing stops listening, so speech never overwrites what the user types. */
  onTypingStart: () => void
  onTapSymptom: (s: SymptomId) => void
}) {
  const shown = voice.listening && voice.interim ? voice.interim : draft
  return (
    <section className="screen">
      <Assistant title={t(lang, 'describeQ')} speaking={voice.speaking} listening={voice.listening}>
        <p className="bubble-sub">{t(lang, 'describeHint')}</p>
      </Assistant>
      {voice.available && <MicButton lang={lang} listening={voice.listening} onClick={voice.onMic} giant />}
      <div className="card type-card">
        <label className="type-label" htmlFor="transcript">
          <Pencil size={16} aria-hidden="true" /> {voice.available ? t(lang, 'orType') : t(lang, 'transcriptLabel')}
        </label>
        <textarea
          id="transcript"
          ref={textareaRef}
          className="transcript"
          lang={lang}
          rows={2}
          value={shown}
          placeholder={t(lang, 'transcriptPlaceholder')}
          onChange={(e) => onDraftChange(e.target.value)}
          onFocus={onTypingStart}
          onClick={onKeyboard}
          data-testid="transcript"
        />
        <BigButton icon={<ArrowRight size={22} />} label={t(lang, 'continue')} variant="primary" onClick={onSubmit} testId="submit-transcript" />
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
      <Assistant title={t(lang, 'confirmQ')} speaking={voice.speaking} listening={voice.listening}>
        <p className="bubble-sub readback" data-testid="readback">
          {readBack(state.symptoms, state.uncertainPain, state.answers.duration, lang)}
        </p>
      </Assistant>
      <div className="card">
        <SymptomChips lang={lang} symptoms={state.symptoms} uncertainPain={state.uncertainPain} onRemove={onRemove} />
        {state.answers.duration && state.answers.duration !== 'unknown' && (
          <p className="duration-pill">
            <CalendarDays size={18} aria-hidden="true" /> {DURATION_LABELS[state.answers.duration][lang]}
          </p>
        )}
        {state.negated.length > 0 && (
          <p className="negated" data-testid="negated">
            <X size={16} aria-hidden="true" /> {t(lang, 'negatedLabel')} {state.negated.map((s) => symptomLabel(s, lang)).join(', ')}
          </p>
        )}
      </div>
      <div className="tile-row">
        <Tile icon={<Check size={28} strokeWidth={3} />} tone="good" label={t(lang, 'yes')} onClick={() => onConfirm(true)} testId="confirm-yes" />
        <Tile icon={<X size={28} strokeWidth={3} />} tone="neutral" label={t(lang, 'no')} onClick={() => onConfirm(false)} testId="confirm-no" />
      </div>
      <div className="link-row">
        <button type="button" className="link-btn" onClick={onSayAgain}>
          <Mic size={18} aria-hidden="true" /> {t(lang, 'sayAgain')}
        </button>
        <button type="button" className="link-btn" onClick={onEdit}>
          <Pencil size={18} aria-hidden="true" /> {t(lang, 'editText')}
        </button>
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

export function ClarifyScreen({ lang, voice, onClarify }: { lang: Lang; voice: VoiceProps; onClarify: (s: SymptomId | null) => void }) {
  return (
    <section className="screen">
      <Assistant title={t(lang, 'clarifyQ')} speaking={voice.speaking} listening={voice.listening} />
      <div className="tile-grid">
        {PAIN_LOCATIONS.map((id) => (
          <Tile
            key={id}
            icon={emoji(SYMPTOM_BY_ID[id].icon)}
            tone={id === 'chest_pain' ? 'danger' : 'primary'}
            label={symptomLabel(id, lang)}
            onClick={() => onClarify(id)}
            testId={`clarify-${id}`}
          />
        ))}
      </div>
      <Tile icon={<CircleHelp size={26} />} tone="neutral" label={t(lang, 'clarifyOther')} onClick={() => onClarify(null)} wide />
      <VoiceBar lang={lang} {...voice} />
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
      // For red-flag questions, "yes" is the warning answer
      return [
        { key: 'yes', icon: <TriangleAlert size={28} />, tone: 'danger', label: YESNO_LABELS.yes[lang], event: { type: 'ANSWER', question, value: 'yes' } },
        { key: 'no', icon: <Check size={28} strokeWidth={3} />, tone: 'good', label: YESNO_LABELS.no[lang], event: { type: 'ANSWER', question, value: 'no' } },
        { key: 'unknown', icon: <CircleHelp size={28} />, tone: 'neutral', label: YESNO_LABELS.unknown[lang], event: { type: 'ANSWER', question, value: 'unknown' } },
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
        icon: v === 'unknown' ? <CircleHelp size={28} /> : <CalendarDays size={28} />,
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
  onAnswer,
}: {
  lang: Lang
  voice: VoiceProps
  question: QuestionId
  onAnswer: (e: AnswerEvent) => void
}) {
  const n = QUESTION_ORDER.indexOf(question) + 1
  const options = answerOptions(question, lang)
  return (
    <section className="screen">
      <p className="progress-pill">{t(lang, 'progress', { n, total: QUESTION_ORDER.length })}</p>
      <Assistant title={QUESTIONS[question][lang]} speaking={voice.speaking} listening={voice.listening} />
      <div className={options.length === 3 ? 'tile-grid tile-grid-3' : 'tile-grid'}>
        {options.map((o) => (
          <Tile key={o.key} icon={o.icon} tone={o.tone} label={o.label} onClick={() => onAnswer(o.event)} testId={`answer-${question}-${o.key}`} />
        ))}
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

export function ResultScreen({
  lang,
  state,
  voice,
  canReplay,
  canDelete,
  onReplay,
  onRestart,
  onDelete,
  onMisheard,
}: {
  lang: Lang
  state: FlowState
  /** Tap the mic and say "మళ్లీ చెప్పు" to hear the guidance again. */
  voice: VoiceProps
  canReplay: boolean
  canDelete: boolean
  onReplay: () => void
  onRestart: () => void
  onDelete: () => void
  onMisheard: () => void
}) {
  const result = state.result
  if (!result) return null
  const tier = TIERS[result.tier]
  const durationLabel = state.answers.duration ? DURATION_LABELS[state.answers.duration][lang] : t(lang, 'notAsked')
  const severityLabel = state.answers.severity ? SEVERITY_LABELS[state.answers.severity][lang] : t(lang, 'notAsked')
  return (
    <section className="screen">
      <TierHero result={result} lang={lang} />

      <div className="card">
        <h3 className="card-title">{t(lang, 'whatNow')}</h3>
        {result.tier === 'emergency' && (
          <>
            <Call108 lang={lang} size="big" />
            {state.symptoms.includes('self_harm') && (
              <a className="call108 call108-normal tele-manas" href="tel:14416" data-testid="tele-manas">
                <MessageCircleHeart size={20} aria-hidden="true" /> {t(lang, 'teleManas')}
              </a>
            )}
          </>
        )}
        {result.tier === 'urgent' && (
          <>
            <p className="with-icon strong">
              <Stethoscope size={22} aria-hidden="true" /> {tier.next[lang]}
            </p>
            <p className="info-title">{t(lang, 'phcTitle')}</p>
            <ul className="place-list">
              {SAMPLE_PHCS.map((p) => (
                <li key={p.en}>
                  <Hospital size={22} aria-hidden="true" /> {p[lang]}
                </li>
              ))}
            </ul>
          </>
        )}
        {result.tier === 'nonurgent' && (
          <ul className="care-list">
            {HOME_CARE.map((h) => (
              <li key={h.en}>
                <House size={20} aria-hidden="true" /> {h[lang]}
              </li>
            ))}
          </ul>
        )}
      </div>

      {result.tier !== 'nonurgent' && (
        <div className="card prep-card">
          <p className="info-title with-icon">
            <ListChecks size={22} aria-hidden="true" /> {t(lang, 'prepTitle')}
          </p>
          <ul className="list prep-list">
            {PREP_ITEMS.map((item) => (
              <li key={item.en}>{item[lang]}</li>
            ))}
          </ul>
        </div>
      )}

      {result.tier === 'emergency' && state.emergencyFromTranscript && (
        <BigButton icon={<Undo2 size={20} />} label={t(lang, 'misheard')} variant="ghost" onClick={onMisheard} />
      )}

      {result.tier !== 'emergency' && (
        <div className="card warn-card">
          <p className="info-title with-icon">
            <TriangleAlert size={20} aria-hidden="true" /> {t(lang, 'warningTitle')}
          </p>
          <ul className="list">
            {WARNING_SIGNS.map((w) => (
              <li key={w.en}>{w[lang]}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="disclaimer" data-testid="disclaimer">
        {t(lang, 'disclaimer')}
      </p>
      <WhyPanel result={result} lang={lang} />

      <section className="card summary" aria-labelledby="summary-title" data-testid="summary">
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

      <div className="btn-row">
        {canReplay && <BigButton icon={<Volume2 size={20} />} label={t(lang, 'replay')} onClick={onReplay} />}
        <BigButton icon={<RotateCcw size={20} />} label={t(lang, 'restart')} variant="primary" onClick={onRestart} testId="restart" />
      </div>
      {canDelete && <BigButton icon={<Trash2 size={20} />} label={t(lang, 'deleteData')} variant="danger" onClick={onDelete} testId="delete-data" />}
      {canReplay && <VoiceBar lang={lang} {...voice} />}
    </section>
  )
}
