import type { RefObject } from 'react'
import { QUESTION_ORDER, type AnswerEvent, type FlowState, type QuestionId } from '../domain/flow'
import { PAIN_LOCATIONS, SYMPTOM_BY_ID } from '../domain/symptoms'
import type { Lang, Patient, SymptomId } from '../domain/types'
import {
  DURATION_LABELS,
  HOME_CARE,
  PATIENT_LABELS,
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
import { BigButton, Call108, IconGrid, ScreenTitle, SymptomChips, TierCard, VoiceBar, WhyPanel } from './components'

export interface VoiceProps {
  available: boolean
  listening: boolean
  interim: string
  onMic: () => void
}

export function WelcomeScreen({ lang, voice, onConsent }: { lang: Lang; voice: VoiceProps; onConsent: (granted: boolean) => void }) {
  return (
    <section className="screen" aria-labelledby="welcome">
      <ScreenTitle>
        <span id="welcome">{t(lang, 'greeting')}</span>
      </ScreenTitle>
      <p className="lead">{t(lang, 'consent')}</p>
      <p className="small">{t(lang, 'consentNote')}</p>
      <div className="btn-row">
        <BigButton icon="✔" label={t(lang, 'consentYes')} variant="primary" onClick={() => onConsent(true)} testId="consent-yes" />
        <BigButton icon="✖" label={t(lang, 'consentNo')} onClick={() => onConsent(false)} testId="consent-no" />
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

export function WhoScreen({ lang, voice, onPatient }: { lang: Lang; voice: VoiceProps; onPatient: (p: Patient) => void }) {
  return (
    <section className="screen">
      <ScreenTitle>{t(lang, 'whoQ')}</ScreenTitle>
      <div className="choice-list">
        {(Object.keys(PATIENT_LABELS) as Patient[]).map((p) => (
          <BigButton key={p} icon={PATIENT_LABELS[p].icon} label={PATIENT_LABELS[p][lang]} onClick={() => onPatient(p)} testId={`patient-${p}`} />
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
      <ScreenTitle>{t(lang, 'describeQ')}</ScreenTitle>
      <p className="small">{t(lang, 'describeHint')}</p>
      {voice.available && (
        <div className="capture-row">
          <button type="button" className={`mic mic-giant ${voice.listening ? 'listening' : ''}`} aria-pressed={voice.listening} onClick={voice.onMic} data-testid="mic">
            <span className="mic-icon" aria-hidden="true">
              🎤
            </span>
            <span className="mic-label">{voice.listening ? t(lang, 'micListening') : t(lang, 'micSpeak')}</span>
          </button>
          <BigButton icon="⌨️" label={t(lang, 'keyboard')} onClick={onKeyboard} />
        </div>
      )}
      <label className="transcript-label" htmlFor="transcript">
        {t(lang, 'transcriptLabel')}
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
        data-testid="transcript"
      />
      <BigButton icon="➡️" label={t(lang, 'continue')} variant="primary" onClick={onSubmit} testId="submit-transcript" />
      {showGrid && <IconGrid lang={lang} onTap={onTapSymptom} />}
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
      <ScreenTitle>{t(lang, 'confirmQ')}</ScreenTitle>
      <p className="lead" data-testid="readback">
        {readBack(state.symptoms, state.uncertainPain, state.answers.duration, lang)}
      </p>
      <SymptomChips lang={lang} symptoms={state.symptoms} uncertainPain={state.uncertainPain} onRemove={onRemove} />
      {state.negated.length > 0 && (
        <p className="negated" data-testid="negated">
          {t(lang, 'negatedLabel')} {state.negated.map((s) => symptomLabel(s, lang)).join(', ')}
        </p>
      )}
      <div className="btn-row">
        <BigButton icon="✔" label={t(lang, 'yes')} variant="primary" onClick={() => onConfirm(true)} testId="confirm-yes" />
        <BigButton icon="✖" label={t(lang, 'no')} onClick={() => onConfirm(false)} testId="confirm-no" />
      </div>
      <div className="btn-row">
        <BigButton icon="🎤" label={t(lang, 'sayAgain')} variant="ghost" onClick={onSayAgain} />
        <BigButton icon="✏️" label={t(lang, 'editText')} variant="ghost" onClick={onEdit} />
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

export function ClarifyScreen({ lang, voice, onClarify }: { lang: Lang; voice: VoiceProps; onClarify: (s: SymptomId | null) => void }) {
  return (
    <section className="screen">
      <ScreenTitle>{t(lang, 'clarifyQ')}</ScreenTitle>
      <div className="choice-list">
        {PAIN_LOCATIONS.map((id) => (
          <BigButton key={id} icon={SYMPTOM_BY_ID[id].icon} label={symptomLabel(id, lang)} onClick={() => onClarify(id)} testId={`clarify-${id}`} />
        ))}
        <BigButton icon="❔" label={t(lang, 'clarifyOther')} onClick={() => onClarify(null)} />
      </div>
      <VoiceBar lang={lang} {...voice} />
    </section>
  )
}

function answerOptions(question: QuestionId, lang: Lang): { key: string; icon: string; label: string; event: AnswerEvent }[] {
  switch (question) {
    case 'breathing':
    case 'chestOrDizzy':
      return (['yes', 'no', 'unknown'] as const).map((v) => ({
        key: v,
        icon: v === 'yes' ? '✔' : v === 'no' ? '✖' : '❔',
        label: YESNO_LABELS[v][lang],
        event: { type: 'ANSWER', question, value: v },
      }))
    case 'duration':
      return (['today', 'days2to3', 'over3', 'unknown'] as const).map((v) => ({
        key: v,
        icon: v === 'unknown' ? '❔' : '📅',
        label: DURATION_LABELS[v][lang],
        event: { type: 'ANSWER', question: 'duration', value: v },
      }))
    case 'severity':
      return (['mild', 'moderate', 'severe', 'unknown'] as const).map((v) => ({
        key: v,
        icon: { mild: '🙂', moderate: '😐', severe: '😣', unknown: '❔' }[v],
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
  return (
    <section className="screen">
      <p className="progress">{t(lang, 'progress', { n, total: QUESTION_ORDER.length })}</p>
      <ScreenTitle>{QUESTIONS[question][lang]}</ScreenTitle>
      <div className="choice-list">
        {answerOptions(question, lang).map((o) => (
          <BigButton key={o.key} icon={o.icon} label={o.label} onClick={() => onAnswer(o.event)} testId={`answer-${question}-${o.key}`} />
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
      <ScreenTitle>{tier.title[lang]}</ScreenTitle>
      <TierCard result={result} lang={lang} />
      {result.tier === 'emergency' && (
        <>
          <Call108 lang={lang} size="big" />
          {state.symptoms.includes('self_harm') && (
            <a className="call108 call108-normal tele-manas" href="tel:14416" data-testid="tele-manas">
              <span aria-hidden="true">💬</span> {t(lang, 'teleManas')}
            </a>
          )}
          {state.emergencyFromTranscript && <BigButton icon="↩️" label={t(lang, 'misheard')} variant="ghost" onClick={onMisheard} />}
        </>
      )}
      {result.tier === 'urgent' && (
        <div className="info-box">
          <p className="info-title">{t(lang, 'phcTitle')}</p>
          <ul className="list">
            {SAMPLE_PHCS.map((p) => (
              <li key={p.en}>🏥 {p[lang]}</li>
            ))}
          </ul>
        </div>
      )}
      {result.tier === 'nonurgent' && (
        <div className="info-box">
          <p className="info-title">{t(lang, 'homeCareTitle')}</p>
          <ul className="list">
            {HOME_CARE.map((h) => (
              <li key={h.en}>{h[lang]}</li>
            ))}
          </ul>
        </div>
      )}
      {result.tier !== 'emergency' && (
        <div className="info-box warn">
          <p className="info-title">{t(lang, 'warningTitle')}</p>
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

      <section className="summary" aria-labelledby="summary-title" data-testid="summary">
        <h3 id="summary-title">{t(lang, 'summary')}</h3>
        <dl>
          <dt>{t(lang, 'sumPatient')}</dt>
          <dd>{state.patient ? PATIENT_LABELS[state.patient][lang] : t(lang, 'notAsked')}</dd>
          <dt>{t(lang, 'sumSymptoms')}</dt>
          <dd>{state.symptoms.map((s) => symptomLabel(s, lang)).join(', ')}</dd>
          <dt>{t(lang, 'sumDuration')}</dt>
          <dd>{durationLabel}</dd>
          <dt>{t(lang, 'sumSeverity')}</dt>
          <dd>{severityLabel}</dd>
          <dt>{t(lang, 'sumNext')}</dt>
          <dd>{tier.next[lang]}</dd>
        </dl>
      </section>

      <div className="btn-row">
        {canReplay && <BigButton icon="🔁" label={t(lang, 'replay')} onClick={onReplay} />}
        <BigButton icon="↺" label={t(lang, 'restart')} variant="primary" onClick={onRestart} testId="restart" />
      </div>
      {canDelete && <BigButton icon="🗑" label={t(lang, 'deleteData')} variant="danger" onClick={onDelete} testId="delete-data" />}
      {canReplay && <VoiceBar lang={lang} {...voice} />}
    </section>
  )
}
