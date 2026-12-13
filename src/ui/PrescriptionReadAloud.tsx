import { useState } from 'react'
import { Bell, MessageCircleQuestion, RotateCcw, Square, Volume2, VolumeX } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { decryptedPageUrl } from '../prescription/api'
import { medicineReadAloudSentence, prescriptionReadAloudLines } from '../prescription/readAloud'
import { isPrescriptionQuestion } from '../prescription/questions'
import type { ConfirmedPrescription } from '../prescription/types'
import { summarySentence, purposeSentence } from '../prescription/uses'
import { interpretReviewAnswer } from '../prescription/voiceCommands'
import { useVoiceStep, type RxVoice } from './useVoiceStep'

export function PrescriptionReadAloud({
  lang,
  rx,
  voice,
  onAsk,
  onReminders,
  onNewScan,
}: {
  lang: Lang
  rx: ConfirmedPrescription
  voice: RxVoice
  /** With the question, when the person has already asked it. */
  onAsk: (question?: string) => void
  onReminders: () => void
  onNewScan: () => void
}) {
  const canReadAloud = voice.canSpeak
  const [photoMissing, setPhotoMissing] = useState(false)
  useVoiceStep(voice, 'medicines', [...prescriptionReadAloudLines(rx, lang), t(lang, 'rxVAfterRead')], (text) => {
    if (/(రిమైండ|గుర్తు|remind)/i.test(text)) {
      onReminders()
      return true
    }
    if (isPrescriptionQuestion(text, rx, lang)) {
      onAsk(text)
      return true
    }
    if (/(కొత్త|\bnew\b)/i.test(text)) {
      onNewScan()
      return true
    }
    if (/(ప్రశ్న|అడగ|అడుగు|question|\bask\b)/i.test(text)) {
      onAsk()
      return true
    }
    const answer = interpretReviewAnswer(text)?.kind
    if (answer === 'yes') onReminders()
    else if (answer === 'replay') voice.convo?.replay()
    else if (answer === 'no') return true
    else if (text.trim().split(/\s+/).length > 1) onAsk(text)
    else return false
    return true
  })

  return (
    <section className="screen" data-testid="rx-confirmed-screen">
      <h2 className="screen-title">{t(lang, 'rxConfirmedTitle')}</h2>

      {!canReadAloud && (
        <p className="voice-note" role="status" data-testid="voice-missing">
          <VolumeX size={18} aria-hidden="true" /> {t(lang, 'voiceMissing')}
        </p>
      )}
      {voice.speaking ? (
        <button type="button" className="big-btn primary" onClick={() => voice.convo?.stop()} data-testid="rx-stop">
          <Square size={20} aria-hidden="true" />
          <span>{t(lang, 'rxStop')}</span>
        </button>
      ) : (
        <button
          type="button"
          className="big-btn primary"
          onClick={() => voice.convo?.replay()}
          disabled={!canReadAloud}
          data-testid="rx-read-all"
        >
          <Volume2 size={22} aria-hidden="true" />
          <span>{t(lang, 'rxReadAll')}</span>
        </button>
      )}

      {rx.medicines.map((med, idx) => {
        const sentence = medicineReadAloudSentence(med, lang)
        const use = med.name === 'UNREADABLE' ? null : purposeSentence(med.name, lang)
        return (
          <div key={med.id} className="card med-card" data-testid={`confirmed-med-${idx}`}>
            <div className="med-text">
              <p className="lead" data-testid={`med-sentence-${idx}`}>
                {sentence}
              </p>
              {use && (
                <p className="med-use" data-testid={`med-use-${idx}`}>
                  {use}
                </p>
              )}
            </div>
            <button
              type="button"
              className="med-listen"
              onClick={() => voice.convo?.say(use ? [sentence, use] : [sentence])}
              disabled={!canReadAloud}
              aria-label={`${t(lang, 'listenNow')}: ${med.name}`}
              data-testid={`read-med-${idx}`}
            >
              <Volume2 size={24} aria-hidden="true" />
            </button>
          </div>
        )
      })}

      <div className="card bubble-app rx-summary" data-testid="rx-summary">
        <p>{summarySentence(rx, lang)}</p>
      </div>

      <button type="button" className="big-btn primary" onClick={() => onAsk()} data-testid="rx-go-ask">
        <MessageCircleQuestion size={22} aria-hidden="true" />
        <span>{t(lang, 'rxAskTitle')}</span>
      </button>
      <button type="button" className="big-btn secondary" onClick={onReminders} data-testid="rx-go-reminders">
        <Bell size={20} aria-hidden="true" />
        <span>{t(lang, 'remTitle')}</span>
      </button>
      <button type="button" className="big-btn ghost" onClick={onNewScan} data-testid="rx-new-scan">
        <RotateCcw size={18} aria-hidden="true" />
        <span>{t(lang, 'rxNewScan')}</span>
      </button>
      {!rx.is_demo && !photoMissing && (
        <img
          className="saved-photo"
          src={decryptedPageUrl(rx.prescription_id, 0)}
          alt={t(lang, 'rxPhoto')}
          onError={() => setPhotoMissing(true)}
          data-testid="rx-saved-photo"
        />
      )}
      <p className="disclaimer" data-testid="rx-confirmed-disclaimer">
        {t(lang, 'disclaimer')} {t(lang, 'rxNotMedical')}
      </p>
    </section>
  )
}
