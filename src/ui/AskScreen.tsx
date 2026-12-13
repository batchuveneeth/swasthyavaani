import { useEffect, useRef, useState } from 'react'
import { Send, ShieldCheck } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { askPrescriptionRemote } from '../prescription/api'
import { answerFromPrescription, spokenPieces, type RxAnswer } from '../prescription/questions'
import type { ConfirmedPrescription } from '../prescription/types'
import { interpretReviewAnswer } from '../prescription/voiceCommands'
import { Call108, ListenButton } from './components'
import { useVoiceStep, type RxVoice } from './useVoiceStep'

interface Exchange {
  question: string
  answer: RxAnswer | null
}

const SAMPLES = ['rxAskWhen', 'rxAskFood', 'rxAskDays', 'rxAskFor'] as const

/** Ask about a saved prescription by voice or text. Answers come from the prescription first, Gemini only if allowed. */
export function AskScreen({
  lang,
  rx,
  voice,
  firstQuestion = null,
  onDone,
}: {
  lang: Lang
  rx: ConfirmedPrescription
  voice: RxVoice
  /** Already asked aloud on the previous screen. */
  firstQuestion?: string | null
  onDone: () => void
}) {
  const [firstAnswer] = useState(() => (firstQuestion ? answerFromPrescription(firstQuestion, rx, lang) : null))
  const [log, setLog] = useState<Exchange[]>(() => (firstQuestion && firstAnswer ? [{ question: firstQuestion, answer: firstAnswer }] : []))
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [cloud, setCloud] = useState(false)
  /** A question that needs Gemini, waiting for the user's permission. */
  const [waiting, setWaiting] = useState<string | null>(firstAnswer ? null : firstQuestion)
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (log.length > 0 || waiting) endRef.current?.scrollIntoView({ block: 'end' })
  }, [log, waiting, busy])

  const reply = (question: string, answer: RxAnswer) => setLog((l) => [...l, { question, answer }])

  const askCloud = async (question: string) => {
    setWaiting(null)
    setBusy(true)
    const kind = await askPrescriptionRemote(question, rx, lang)
    if (!alive.current) return
    setBusy(false)
    if (kind === null) reply(question, { kind: 'ask_doctor', text: t(lang, 'rxAskFailed') })
    else if (kind.kind === 'emergency') reply(question, { kind: 'emergency', text: t(lang, 'rxAskEmergency') })
    else if (kind.kind === 'ask_doctor') reply(question, { kind: 'ask_doctor', text: t(lang, 'rxAskDoctor') })
    else reply(question, { kind: 'answer', text: `${kind.answer} ${t(lang, 'rxNotMedical')}` })
  }

  const ask = (raw: string) => {
    const question = raw.trim()
    if (!question || busy) return
    setDraft('')
    setTyping(false)
    const local = answerFromPrescription(question, rx, lang)
    if (local) {
      setWaiting(null)
      reply(question, local)
    } else if (cloud) void askCloud(question)
    else setWaiting(question)
  }

  const allow = (ok: boolean) => {
    if (!waiting) return
    if (ok) {
      setCloud(true)
      void askCloud(waiting)
    } else {
      reply(waiting, { kind: 'ask_doctor', text: t(lang, 'rxAskDoctor') })
      setWaiting(null)
    }
  }

  const last = log.at(-1)?.answer
  const spoken = waiting ? [t(lang, 'rxAskConsent')] : last ? [...spokenPieces(last.text), t(lang, 'rxAskMore')] : [t(lang, 'rxAskPrompt')]
  useVoiceStep(voice, typing || busy ? null : `${log.length}:${waiting ?? ''}`, spoken, (text) => {
    if (waiting) {
      const a = interpretReviewAnswer(text)?.kind
      if (a !== 'yes' && a !== 'no') return false
      allow(a === 'yes')
      return true
    }
    if (/^(వద్దు|చాలు|లేదు|no|nothing|stop|that.?s all)[.!]?$/i.test(text.trim())) onDone()
    else ask(text)
    return true
  })

  return (
    <section className="screen" data-testid="rx-ask-screen">
      <div className="assistant">
        {voice.canSpeak && <ListenButton label={t(lang, 'listenNow')} speaking={voice.speaking} onClick={() => voice.convo?.replay()} />}
        <h2 className="screen-title">{t(lang, 'rxAskTitle')}</h2>
      </div>

      <div className="chip-row">
        {SAMPLES.map((id) => (
          <button key={id} type="button" className="pill-btn" onClick={() => ask(t(lang, id))} disabled={busy} data-testid={id}>
            {t(lang, id)}
          </button>
        ))}
      </div>

      <div className="chat" role="log" aria-live="polite">
        {log.map((x, i) => (
          <div key={i} className="chat-turn">
            <p className="bubble bubble-user">{x.question}</p>
            <div className="bubble bubble-app" data-testid={`rx-answer-${i}`} data-kind={x.answer?.kind}>
              <p>{x.answer?.text}</p>
              {x.answer?.kind === 'emergency' && <Call108 lang={lang} size="big" />}
            </div>
          </div>
        ))}
        {waiting && (
          <div className="chat-turn">
            <p className="bubble bubble-user">{waiting}</p>
            <div className="card consent-card" data-testid="rx-ask-consent">
              <p>
                <ShieldCheck size={22} aria-hidden="true" /> {t(lang, 'rxAskConsent')}
              </p>
              <div className="btn-row">
                <button type="button" className="big-btn primary" onClick={() => allow(true)} data-testid="rx-ask-allow">
                  {t(lang, 'yes')}
                </button>
                <button type="button" className="big-btn secondary" onClick={() => allow(false)} data-testid="rx-ask-deny">
                  {t(lang, 'no')}
                </button>
              </div>
            </div>
          </div>
        )}
        {busy && (
          <p className="notice notice-info" role="status">
            {t(lang, 'aiThinking')}
          </p>
        )}
      </div>

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault()
          ask(draft)
        }}
      >
        <input
          type="text"
          value={draft}
          maxLength={400}
          placeholder={t(lang, 'rxAskPlaceholder')}
          aria-label={t(lang, 'rxAskPlaceholder')}
          onFocus={() => setTyping(true)}
          onChange={(e) => setDraft(e.target.value)}
          data-testid="rx-ask-input"
        />
        <button type="submit" className="med-listen" disabled={busy || !draft.trim()} aria-label={t(lang, 'rxAskSend')} data-testid="rx-ask-send">
          <Send size={22} aria-hidden="true" />
        </button>
      </form>
      <p className="disclaimer">
        {t(lang, 'disclaimer')} {t(lang, 'rxNotMedical')}
      </p>
      <div ref={endRef} />
    </section>
  )
}
