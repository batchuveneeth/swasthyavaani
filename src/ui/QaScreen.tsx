import { useState } from 'react'
import { MessageCircleQuestion, Mic, Send, TriangleAlert, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { answerGroundedQuestion, type QaResponse } from '../prescription/qa'
import type { ConfirmedPrescription } from '../prescription/types'

const QUICK_QUESTIONS: Array<{ te: string; en: string }> = [
  { te: 'ఈ మాత్ర ఎప్పుడు వేసుకోవాలి?', en: 'When should I take this tablet?' },
  { te: 'Paracetamol భోజనం తర్వాతనా ముందా?', en: 'Should I take Paracetamol before or after food?' },
  { te: 'Pantoprazole ఎన్ని రోజులు వేసుకోవాలి?', en: 'How many days for Pantoprazole?' },
  { te: 'డాక్టర్ ఎవరు?', en: 'Who is the doctor?' },
]

export function QaScreen({
  lang,
  rx,
  canReadAloud,
  voiceAvailable,
  onReadAloud,
  onListenOnce,
}: {
  lang: Lang
  rx: ConfirmedPrescription
  canReadAloud: boolean
  voiceAvailable: boolean
  onReadAloud: (text: string) => void
  onListenOnce?: () => Promise<string | null>
}) {
  const [question, setQuestion] = useState('')
  const [lastQuery, setLastQuery] = useState('')
  const [lastAnswer, setLastAnswer] = useState('')
  const [response, setResponse] = useState<QaResponse | null>(null)

  const ask = (q: string, selectedMedId?: string) => {
    const trimmed = q.trim()
    if (!trimmed) return
    setLastQuery(trimmed)
    const res = answerGroundedQuestion(trimmed, rx, lang, { lastAnswer }, selectedMedId)
    setResponse(res)
    if (res.status !== 'ambiguous') setLastAnswer(res.answer)
    if (canReadAloud) onReadAloud(res.answer)
  }

  const askByVoice = async () => {
    if (!onListenOnce) return
    const spoken = await onListenOnce()
    if (spoken) {
      setQuestion(spoken)
      ask(spoken)
    }
  }

  return (
    <section className="card qa-card" data-testid="rx-qa-panel">
      <div className="rx-card-head">
        <h3 className="card-title with-icon">
          <MessageCircleQuestion size={20} aria-hidden="true" /> {t(lang, 'qaTitle')}
        </h3>
      </div>
      <p className="small">{t(lang, 'qaHint')}</p>

      <div className="suggestion-row">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q.en}
            type="button"
            className="pill-btn"
            onClick={() => {
              setQuestion(q[lang])
              ask(q[lang])
            }}
            data-testid={`qa-chip-${q.en.slice(0, 12).replace(/\s+/g, '-').toLowerCase()}`}
          >
            {q[lang]}
          </button>
        ))}
      </div>

      <form
        className="step-text-bar"
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
        }}
      >
        <input
          type="text"
          className="step-text-input"
          lang={lang}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t(lang, 'qaPlaceholder')}
          data-testid="qa-input"
        />
        <button type="submit" className="pill-btn pill-primary" data-testid="qa-submit">
          <Send size={15} aria-hidden="true" />
        </button>
        {voiceAvailable && onListenOnce && (
          <button type="button" className="pill-btn" onClick={() => void askByVoice()} data-testid="qa-mic">
            <Mic size={16} aria-hidden="true" />
          </button>
        )}
      </form>

      {response && (
        <div
          className={`qa-answer ${response.status === 'refused' ? 'notice notice-error' : 'card'}`}
          role="status"
          data-testid="qa-answer"
        >
          <div className="rx-card-head">
            {response.status === 'refused' && <TriangleAlert size={18} aria-hidden="true" />}
            <p className="lead" data-testid="qa-answer-text">
              {response.answer}
            </p>
            <button
              type="button"
              className="pill-btn"
              onClick={() => onReadAloud(response.answer)}
              disabled={!canReadAloud}
              data-testid="qa-read-aloud"
            >
              <Volume2 size={15} aria-hidden="true" />
              <span>{t(lang, 'readAloud')}</span>
            </button>
          </div>

          {response.status === 'ambiguous' && response.candidates && (
            <div className="suggestion-row" data-testid="qa-candidates">
              {response.candidates.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="pill-btn pill-primary"
                  onClick={() => ask(lastQuery, m.id)}
                  data-testid={`qa-pick-${m.id}`}
                >
                  {m.name} {m.strength !== 'UNREADABLE' ? m.strength : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
