import { Bell, RotateCcw, Square, Volume2, VolumeX } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { medicineReadAloudSentence, prescriptionReadAloudLines } from '../prescription/readAloud'
import type { ConfirmedPrescription } from '../prescription/types'
import { interpretReviewAnswer } from '../prescription/voiceCommands'
import { useVoiceStep, type RxVoice } from './useVoiceStep'

export function PrescriptionReadAloud({
  lang,
  rx,
  voice,
  onReminders,
  onNewScan,
}: {
  lang: Lang
  rx: ConfirmedPrescription
  voice: RxVoice
  onReminders: () => void
  onNewScan: () => void
}) {
  const canReadAloud = voice.canSpeak
  useVoiceStep(voice, 'medicines', [...prescriptionReadAloudLines(rx, lang), t(lang, 'rxVAfterRead')], (text) => {
    if (/(రిమైండ|గుర్తు|remind)/i.test(text)) {
      onReminders()
      return true
    }
    if (/(కొత్త|\bnew\b)/i.test(text)) {
      onNewScan()
      return true
    }
    const answer = interpretReviewAnswer(text)?.kind
    if (answer === 'yes') onReminders()
    else if (answer === 'replay') voice.convo?.replay()
    else if (answer !== 'no') return false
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
        return (
          <div key={med.id} className="card med-card" data-testid={`confirmed-med-${idx}`}>
            <p className="lead" data-testid={`med-sentence-${idx}`}>
              {sentence}
            </p>
            <button
              type="button"
              className="med-listen"
              onClick={() => voice.convo?.say([sentence])}
              disabled={!canReadAloud}
              aria-label={`${t(lang, 'listenNow')}: ${med.name}`}
              data-testid={`read-med-${idx}`}
            >
              <Volume2 size={24} aria-hidden="true" />
            </button>
          </div>
        )
      })}

      <button type="button" className="big-btn secondary" onClick={onReminders} data-testid="rx-go-reminders">
        <Bell size={20} aria-hidden="true" />
        <span>{t(lang, 'remTitle')}</span>
      </button>
      <button type="button" className="big-btn ghost" onClick={onNewScan} data-testid="rx-new-scan">
        <RotateCcw size={18} aria-hidden="true" />
        <span>{t(lang, 'rxNewScan')}</span>
      </button>
      <p className="disclaimer" data-testid="rx-confirmed-disclaimer">
        {t(lang, 'disclaimer')} {t(lang, 'rxNotMedical')}
      </p>
    </section>
  )
}
