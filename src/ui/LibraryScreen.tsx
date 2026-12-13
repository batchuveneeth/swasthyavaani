import { useState } from 'react'
import { ChevronRight, FileText, Lock, Trash2, TriangleAlert } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { ApiError, decryptedPageUrl } from '../prescription/api'
import { isPrescriptionQuestion } from '../prescription/questions'
import type { ConfirmedPrescription } from '../prescription/types'
import { interpretReviewAnswer } from '../prescription/voiceCommands'
import { ListenButton } from './components'
import { useVoiceStep, type RxVoice } from './useVoiceStep'

const known = (s: string) => (s && s !== 'UNREADABLE' ? s : '')

function Thumb({ rx }: { rx: ConfirmedPrescription }) {
  const [failed, setFailed] = useState(false)
  if (rx.is_demo || failed) {
    return (
      <span className="lib-thumb" aria-hidden="true">
        <FileText size={30} />
      </span>
    )
  }
  return <img className="lib-thumb" src={decryptedPageUrl(rx.prescription_id, 0)} alt="" loading="lazy" onError={() => setFailed(true)} />
}

/** Every prescription the user has saved: open, hear, or delete it. */
export function LibraryScreen({
  lang,
  items,
  voice,
  onOpen,
  onAsk,
  onDelete,
  onNewScan,
}: {
  lang: Lang
  items: ConfirmedPrescription[]
  voice: RxVoice
  onOpen: (rx: ConfirmedPrescription) => void
  onAsk: (rx: ConfirmedPrescription, question: string) => void
  onDelete: (rx: ConfirmedPrescription) => Promise<void>
  onNewScan: () => void
}) {
  const [asking, setAsking] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async (rx: ConfirmedPrescription) => {
    setBusy(true)
    setError(null)
    try {
      await onDelete(rx)
      setAsking(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.forLang(lang) : t(lang, 'rxDeleteFailed'))
    } finally {
      setBusy(false)
    }
  }

  const target = items.find((x) => x.prescription_id === asking)
  const prompt = target ? 'rxDeleteAsk' : items.length > 0 ? 'rxVLibrary' : 'rxLibraryEmpty'
  useVoiceStep(voice, busy ? null : `${asking ?? ''}:${items.length}:${error ?? ''}`, error ? [error] : [t(lang, prompt)], (text) => {
    const a = interpretReviewAnswer(text)?.kind
    if (target) {
      if (a === 'yes') void remove(target)
      else if (a === 'no') setAsking(null)
      else return false
      return true
    }
    // The answer names the medicines, so it is clear which prescription it is about: the newest
    if (items[0] && isPrescriptionQuestion(text, items[0], lang)) {
      onAsk(items[0], text)
      return true
    }
    if (a === 'yes') {
      if (items[0]) onOpen(items[0])
      else onNewScan()
      return true
    }
    return a === 'no'
  })

  return (
    <section className="screen" data-testid="rx-library-screen">
      <div className="assistant">
        {voice.canSpeak && <ListenButton label={t(lang, 'listenNow')} speaking={voice.speaking} onClick={() => voice.convo?.replay()} />}
        <h2 className="screen-title">{t(lang, 'rxLibraryTitle')}</h2>
      </div>
      {error && (
        <div className="notice notice-error" role="alert" data-testid="rx-delete-error">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {items.length === 0 && (
        <>
          <p className="lead">{t(lang, 'rxLibraryEmpty')}</p>
          <button type="button" className="big-btn primary" onClick={onNewScan}>
            {t(lang, 'rxNewScan')}
          </button>
        </>
      )}
      {items.map((rx, i) => (
        <div key={rx.prescription_id} className="card lib-card" data-testid={`lib-item-${i}`}>
          <div className="lib-row">
            <button type="button" className="lib-open" onClick={() => onOpen(rx)} data-testid={`lib-open-${i}`}>
              <Thumb rx={rx} />
              <span className="lib-text">
                <strong>{known(rx.doctor) || t(lang, 'navPrescriptions')}</strong>
                <span>{[known(rx.date), rx.is_demo && 'SIMULATED'].filter(Boolean).join(' · ')}</span>
                <span>{rx.medicines.map((m) => known(m.name)).filter(Boolean).join(', ')}</span>
              </span>
              <ChevronRight size={24} aria-hidden="true" />
            </button>
            <button type="button" className="lib-delete" aria-label={t(lang, 'rxDelete')} onClick={() => setAsking(rx.prescription_id)} data-testid={`lib-delete-${i}`}>
              <Trash2 size={22} aria-hidden="true" />
            </button>
          </div>
          {asking === rx.prescription_id && (
            <div className="lib-confirm">
              <p>{t(lang, 'rxDeleteAsk')}</p>
              <div className="btn-row">
                <button type="button" className="big-btn danger" disabled={busy} onClick={() => void remove(rx)} data-testid="lib-delete-yes">
                  {t(lang, 'rxDelete')}
                </button>
                <button type="button" className="big-btn secondary" disabled={busy} onClick={() => setAsking(null)}>
                  {t(lang, 'no')}
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
      <p className="consent-note">
        <Lock size={16} aria-hidden="true" /> {t(lang, 'rxStoredNote')}
      </p>
    </section>
  )
}
