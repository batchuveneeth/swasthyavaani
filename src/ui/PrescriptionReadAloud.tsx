import { useState } from 'react'
import { Gauge, Pause, Play, RotateCcw, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { medicineReadAloudSentence, prescriptionReadAloudLines } from '../prescription/readAloud'
import type { ConfirmedPrescription } from '../prescription/types'
import type { SpeakOptions } from '../speech/types'
import { QaScreen } from './QaScreen'

export function PrescriptionReadAloud({
  lang,
  rx,
  canReadAloud,
  voiceAvailable,
  speaking,
  onSpeakSentences,
  onPause,
  onResume,
  onListenOnce,
  onNewScan,
}: {
  lang: Lang
  rx: ConfirmedPrescription
  canReadAloud: boolean
  voiceAvailable: boolean
  speaking: boolean
  onSpeakSentences: (sentences: string[], options?: SpeakOptions) => void
  onPause: () => void
  onResume: () => void
  onListenOnce?: () => Promise<string | null>
  onNewScan: () => void
}) {
  const [speed, setSpeed] = useState(0.9)
  const [paused, setPaused] = useState(false)

  const fullLines = prescriptionReadAloudLines(rx, lang)

  const readAll = (customRate?: number) => {
    setPaused(false)
    onSpeakSentences(fullLines, { rate: customRate ?? speed })
  }

  const togglePause = () => {
    if (paused) {
      setPaused(false)
      onResume()
    } else {
      setPaused(true)
      onPause()
    }
  }

  return (
    <section className="screen" data-testid="rx-confirmed-screen">
      <div className="card">
        <div className="rx-card-head">
          <h2 className="screen-title">{t(lang, 'rxConfirmedTitle')}</h2>
          <span className="tag" data-testid="rx-reader-badge">
            {t(lang, 'rxReaderUsed')} {rx.readers_used.primary}
            {rx.readers_used.secondary ? ` + ${rx.readers_used.secondary}` : ''}
          </span>
        </div>
        <p className="strong">
          {rx.doctor} {rx.clinic ? `· ${rx.clinic}` : ''} {rx.date ? `· ${rx.date}` : ''}
        </p>

        <div className="btn-row">
          <button type="button" className="big-btn primary" onClick={() => readAll()} disabled={!canReadAloud} data-testid="rx-read-all">
            <Volume2 size={20} aria-hidden="true" />
            <span>{t(lang, 'rxReadAll')}</span>
          </button>
          <button type="button" className="pill-btn" onClick={() => readAll(0.7)} disabled={!canReadAloud} data-testid="rx-slower">
            <Gauge size={16} aria-hidden="true" />
            <span>{t(lang, 'rxSlower')}</span>
          </button>
          <button type="button" className="pill-btn" onClick={togglePause} disabled={!canReadAloud || (!speaking && !paused)} data-testid="rx-pause-resume">
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            <span>{paused ? t(lang, 'rxResume') : t(lang, 'rxPause')}</span>
          </button>
          <button type="button" className="pill-btn" onClick={() => readAll()} disabled={!canReadAloud} data-testid="rx-repeat">
            <RotateCcw size={16} aria-hidden="true" />
            <span>{t(lang, 'rxRepeat')}</span>
          </button>
        </div>

        <label className="speed-control">
          <span>
            {t(lang, 'rxSpeedLabel')} {speed.toFixed(1)}x
          </span>
          <input
            type="range"
            min="0.6"
            max="1.3"
            step="0.1"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            data-testid="rx-speed-slider"
          />
        </label>
      </div>

      {rx.medicines.map((med, idx) => {
        const sentence = medicineReadAloudSentence(med, lang)
        return (
          <div key={med.id} className="card" data-testid={`confirmed-med-${idx}`}>
            <div className="rx-card-head">
              <strong>
                {med.name} {med.strength !== 'UNREADABLE' ? med.strength : ''}
              </strong>
              <button
                type="button"
                className="pill-btn"
                onClick={() => onSpeakSentences([sentence], { rate: speed })}
                disabled={!canReadAloud}
                data-testid={`read-med-${idx}`}
              >
                <Volume2 size={15} aria-hidden="true" />
                <span>{t(lang, 'readAloud')}</span>
              </button>
            </div>
            <p className="lead" data-testid={`med-sentence-${idx}`}>
              {sentence}
            </p>
          </div>
        )
      })}

      <QaScreen
        lang={lang}
        rx={rx}
        canReadAloud={canReadAloud}
        voiceAvailable={voiceAvailable}
        onReadAloud={(text) => onSpeakSentences([text], { rate: speed })}
        onListenOnce={onListenOnce}
      />

      <p className="disclaimer" data-testid="rx-confirmed-disclaimer">
        {t(lang, 'disclaimer')} {t(lang, 'rxNotMedical')}
      </p>

      <button type="button" className="big-btn secondary" onClick={onNewScan} data-testid="rx-new-scan">
        <RotateCcw size={18} aria-hidden="true" />
        <span>{t(lang, 'rxNewScan')}</span>
      </button>
    </section>
  )
}
