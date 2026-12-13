import type { ReactNode, RefObject } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Brain,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  HeartPulse,
  MapPin,
  MessageCircleHeart,
  PersonStanding,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react'
import { QUESTION_ORDER, type AnswerEvent, type FlowState, type QuestionId } from '../domain/flow'
import { PAIN_LOCATIONS, SYMPTOM_BY_ID } from '../domain/symptoms'
import type { Lang, Patient, SymptomId } from '../domain/types'
import {
  CHILD_WARNING_SIGN,
  DURATION_LABELS,
  PATIENT_LABELS,
  QUESTIONS,
  SEVERITY_LABELS,
  WARNING_SIGNS,
  YESNO_LABELS,
  readBack,
  symptomLabel,
  t,
} from '../i18n/strings'
import { Assistant, BigButton, Call108, IconGrid, ListenButton, MicButton, ScreenTitle, TierHero, Tile, Waveform, type Tone } from './components'

// The users are mostly elderly: each screen asks one thing, with large answers and no helper text.

export interface VoiceProps {
  available: boolean
  listening: boolean
  speaking: boolean
  interim: string
  onMic: () => void
  onReadAloud?: () => void
}

const emoji = (e: string) => <span className="tile-emoji">{e}</span>

/** The one question on a screen, with a Listen button when a voice is available. */
function Prompt({ lang, voice, title }: { lang: Lang; voice: VoiceProps; title: string }) {
  return (
    <Assistant
      title={title}
      speaking={voice.speaking}
      onReadAloud={voice.onReadAloud}
      readAloudLabel={t(lang, 'listenNow')}
    />
  )
}

export function WelcomeScreen({
  lang,
  voice,
  onStartCheck,
  onPrescription,
}: {
  lang: Lang
  voice: VoiceProps
  onStartCheck: () => void
  onPrescription: () => void
}) {
  return (
    <section className="screen screen-home">
      <ScreenTitle>{t(lang, 'greeting')}</ScreenTitle>
      {voice.onReadAloud && (
        <ListenButton label={t(lang, 'listenNow')} speaking={voice.speaking} onClick={voice.onReadAloud} showLabel />
      )}
      <button type="button" className="home-action home-action-primary" onClick={onStartCheck} data-testid="start-check">
        <span className="home-picture" aria-hidden="true">🤒</span>
        <span className="home-label">{t(lang, 'homeHelp')}</span>
        <ChevronRight size={28} aria-hidden="true" />
      </button>
      <button type="button" className="home-action" onClick={onPrescription} data-testid="start-rx">
        <span className="home-picture" aria-hidden="true">💊</span>
        <span className="home-label">{t(lang, 'homeRx')}</span>
        <ChevronRight size={28} aria-hidden="true" />
      </button>
    </section>
  )
}

const PATIENT_PICTURES: Record<Patient, string> = { self: '🙋', child: '👶', elderly: '👵', pregnant: '🤰' }

export function WhoScreen({ lang, voice, onPatient }: { lang: Lang; voice: VoiceProps; onPatient: (p: Patient) => void }) {
  return (
    <section className="screen">
      <Prompt lang={lang} voice={voice} title={t(lang, 'whoQ')} />
      <div className="tile-grid">
        {(Object.keys(PATIENT_LABELS) as Patient[]).map((p) => (
          <Tile
            key={p}
            icon={emoji(PATIENT_PICTURES[p])}
            tone="primary"
            label={PATIENT_LABELS[p][lang]}
            onClick={() => onPatient(p)}
            testId={`patient-${p}`}
          />
        ))}
      </div>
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
  /** Typing stops listening, so speech never overwrites what the user types. */
  onTypingStart: () => void
  onTapSymptom: (s: SymptomId) => void
}) {
  const shown = voice.listening && voice.interim ? voice.interim : draft
  return (
    <section className="screen screen-voice">
      <Prompt lang={lang} voice={voice} title={t(lang, 'describeQ')} />
      <Waveform active={voice.listening ? 'listening' : voice.speaking ? 'speaking' : null} />
      {voice.available && <MicButton lang={lang} listening={voice.listening} onClick={voice.onMic} giant />}
      <div className="type-card">
        <label className="sr-only" htmlFor="transcript">
          {t(lang, 'transcriptPlaceholder')}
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
          data-testid="transcript"
        />
        <BigButton
          icon={<ArrowRight size={20} />}
          label={t(lang, 'continue')}
          variant="primary"
          onClick={onSubmit}
          disabled={!shown.trim()}
          testId="submit-transcript"
        />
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
}: {
  lang: Lang
  voice: VoiceProps
  state: FlowState
  onConfirm: (ok: boolean) => void
}) {
  return (
    <section className="screen">
      <Prompt lang={lang} voice={voice} title={t(lang, 'confirmQ')} />
      {state.transcript && (
        <p className="bubble bubble-user" lang={lang}>
          {state.transcript}
        </p>
      )}
      <div className="heard-card bubble bubble-app">
        <p className="readback" data-testid="readback">
          {readBack(state.symptoms, state.uncertainPain, state.answers.duration, lang)}
        </p>
        {state.negated.length > 0 && (
          <p data-testid="negated">
            {t(lang, 'negatedLabel')} {state.negated.map((s) => symptomLabel(s, lang)).join(', ')}
          </p>
        )}
      </div>
      <div className="tile-row">
        <Tile icon={<Check size={28} strokeWidth={2.5} />} tone="good" label={t(lang, 'yes')} onClick={() => onConfirm(true)} testId="confirm-yes" />
        <Tile icon={<RotateCcw size={28} />} tone="neutral" label={t(lang, 'noAgain')} onClick={() => onConfirm(false)} testId="confirm-no" />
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
      <Prompt lang={lang} voice={voice} title={t(lang, 'clarifyQ')} />
      <div className="tile-grid">
        {PAIN_LOCATIONS.map((id) => {
          const IconComp = PAIN_LUCIDE[id]
          return (
            <Tile
              key={id}
              icon={IconComp ? <IconComp size={28} /> : emoji(SYMPTOM_BY_ID[id].icon)}
              tone={id === 'chest_pain' ? 'danger' : 'primary'}
              label={symptomLabel(id, lang)}
              onClick={() => onClarify(id)}
              testId={`clarify-${id}`}
            />
          )
        })}
        <Tile icon={<MapPin size={28} />} tone="neutral" label={t(lang, 'clarifyOther')} onClick={() => onClarify(null)} />
      </div>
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
        { key: 'yes', icon: <Check size={34} strokeWidth={3} />, tone: 'good', label: YESNO_LABELS.yes[lang], event: { type: 'ANSWER', question, value: 'yes' } },
        { key: 'no', icon: <X size={34} strokeWidth={3} />, tone: 'danger', label: YESNO_LABELS.no[lang], event: { type: 'ANSWER', question, value: 'no' } },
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
  onPrev,
}: {
  lang: Lang
  voice: VoiceProps
  question: QuestionId
  onAnswer: (e: AnswerEvent) => void
  onPrev: () => void
}) {
  return (
    <section className="screen">
      <Prompt lang={lang} voice={voice} title={QUESTIONS[question][lang]} />
      <div className="tile-grid">
        {answerOptions(question, lang).map((o) => (
          <Tile key={o.key} icon={o.icon} tone={o.tone} label={o.label} onClick={() => onAnswer(o.event)} testId={`answer-${question}-${o.key}`} />
        ))}
      </div>
      {QUESTION_ORDER.indexOf(question) > 0 && (
        <button type="button" className="link-btn" onClick={onPrev}>
          <ArrowLeft size={18} aria-hidden="true" /> {t(lang, 'prevQuestion')}
        </button>
      )}
    </section>
  )
}

export function ResultScreen({
  lang,
  state,
  onReplay,
  onRestart,
  onMisheard,
}: {
  lang: Lang
  state: FlowState
  /** Undefined when there is no voice for this language. */
  onReplay?: () => void
  onRestart: () => void
  onMisheard: () => void
}) {
  const result = state.result
  if (!result) return null
  const isEmergency = result.tier === 'emergency'
  const signs = state.patient === 'child' ? [...WARNING_SIGNS, CHILD_WARNING_SIGN] : WARNING_SIGNS

  return (
    <section className="screen">
      <TierHero
        result={result}
        lang={lang}
        message={state.aiMessage}
        onReadAloud={onReplay}
        actions={
          isEmergency && (
            <>
              <Call108 lang={lang} size="big" />
              {state.symptoms.includes('self_harm') && (
                <a className="call108 call108-normal tele-manas" href="tel:14416" data-testid="tele-manas">
                  <MessageCircleHeart size={19} aria-hidden="true" /> {t(lang, 'teleManas')}
                </a>
              )}
            </>
          )
        }
      />

      {!isEmergency && (
        <section className="warning-signs" data-testid="warning-signs">
          <h3>{t(lang, 'warningTitle')}</h3>
          <ul>
            {signs.map((w) => (
              <li key={w.en}>{w[lang]}</li>
            ))}
          </ul>
        </section>
      )}

      {isEmergency && state.emergencyFromTranscript && (
        <BigButton icon={<Undo2 size={20} />} label={t(lang, 'misheard')} onClick={onMisheard} testId="misheard" />
      )}
      <BigButton icon={<RotateCcw size={20} />} label={t(lang, 'restart')} variant={isEmergency ? 'ghost' : 'primary'} onClick={onRestart} testId="restart" />
      <p className="disclaimer" data-testid="disclaimer">
        {t(lang, 'disclaimer')}
      </p>
    </section>
  )
}
