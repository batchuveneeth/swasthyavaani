import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  CopyX,
  FilePlus,
  Flag,
  HelpCircle,
  Mic,
  RotateCcw,
  ShieldCheck,
  ZoomIn,
} from 'lucide-react'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import { rx } from '../../i18n/prescriptions'
import { SimulatedRxDocument, ZoomedLinePreview } from '../../ui/Artwork'
import { BigButton } from '../../ui/components'
import { RxScanStepper, RxSubNav } from './components/RxChrome'
import { useRx } from './RxContext'

export function RxVerifyPage() {
  const { lang } = useLang()
  const { showToast } = usePrefs()
  const nav = useNavigate()
  const { draft, loadSample, setDraftField, updateMedicine, confirmDraft, uploadedImageUrl, addPage } = useRx()
  const [selectedMedId, setSelectedMedId] = useState<string>('m1')
  const [cmdText, setCmdText] = useState('')

  useEffect(() => {
    if (!draft) loadSample()
  }, [draft, loadSample])

  if (!draft) return null

  const activeMed = draft.medicines.find((m) => m.id === selectedMedId) ?? draft.medicines[0]
  const activeIdx = Math.max(
    0,
    draft.medicines.findIndex((m) => m.id === activeMed?.id),
  )

  const flaggedMeds = draft.medicines.filter(
    (m) => !m.resolved && (m.flags.name !== 'ok' || m.flags.strength !== 'ok' || m.flags.frequency !== 'ok' || m.flags.duration === 'uncertain'),
  )
  const remainingCount = flaggedMeds.length

  const resolveMedicine = (id: string, mode: 'confirm' | 'unreadable', newName?: string) => {
    const target = draft.medicines.find((m) => m.id === id)
    if (!target) return
    if (mode === 'confirm') {
      updateMedicine(id, {
        ...(newName ? { name: newName } : {}),
        flags: { name: 'ok', strength: 'ok', frequency: 'ok', duration: 'ok' },
        resolved: true,
      })
    } else {
      updateMedicine(id, {
        flags: { ...target.flags, frequency: 'unreadable' },
        resolved: true,
      })
    }
  }

  const runQuickCommand = (cmd: 'confirm' | 'unreadable') => {
    const nextFlagged = flaggedMeds[0]
    if (!nextFlagged) return
    resolveMedicine(nextFlagged.id, cmd)
    showToast({
      tone: 'info',
      text:
        cmd === 'confirm'
          ? lang === 'te'
            ? `${nextFlagged.name} నిర్ధారించబడింది`
            : `${nextFlagged.name} confirmed`
          : lang === 'te'
            ? `${nextFlagged.name} చదవలేనిదిగా గుర్తించబడింది`
            : `${nextFlagged.name} marked unreadable`,
    })
  }

  const handleCmdInput = () => {
    const v = cmdText.trim().toLowerCase()
    if (!v) return
    if (v.includes('unread') || v.includes('చదవ')) runQuickCommand('unreadable')
    else runQuickCommand('confirm')
    setCmdText('')
  }

  return (
    <div className="rx-workspace">
      <RxSubNav />
      <RxScanStepper step={2} />

      <section className="screen rx-verify-layout">
        <div className="rx-split-12">
          {/* LEFT PANEL: Original Document + Zoomed Line */}
          <aside className="surface-panel rx-image-pane" aria-label={rx(lang, 'originalImage')}>
            <div className="rx-section-head">
              <h3 className="card-title">{rx(lang, 'originalImage')}</h3>
              <span className="rx-badge font-mono">Page 1 / 1</span>
            </div>

            <SimulatedRxDocument
              doctor={draft.doctor}
              clinic={draft.clinic}
              date={draft.date}
              medicines={draft.medicines}
              selectedId={activeMed?.id}
              onSelectLine={(id) => setSelectedMedId(id)}
              uploadedImageUrl={uploadedImageUrl}
            />

            <div className="rx-zoom-wrap">
              <div className="rx-section-head">
                <span className="with-icon-center small strong">
                  <ZoomIn size={15} aria-hidden="true" /> {rx(lang, 'zoomLine')}
                </span>
                <span className="small font-mono">2.4x</span>
              </div>
              <ZoomedLinePreview med={activeMed} index={activeIdx} uploadedImageUrl={uploadedImageUrl} />
            </div>

            <div className="rx-two-btns">
              <button type="button" className="demo-chip" onClick={() => nav('/prescriptions/scan/capture')}>
                <RotateCcw size={14} aria-hidden="true" /> {rx(lang, 'retake')}
              </button>
              <button
                type="button"
                className="demo-chip"
                onClick={() => {
                  addPage()
                  showToast({ tone: 'info', text: lang === 'te' ? 'కొత్త పేజీ జోడించబడింది' : 'Page added' })
                }}
              >
                <FilePlus size={14} aria-hidden="true" /> {rx(lang, 'addPage')}
              </button>
            </div>
          </aside>

          {/* RIGHT PANEL: Consolidated Review & Inline Editor */}
          <div className="surface-panel rx-verify-panel">
            <div className="rx-section-head">
              <h3 className="card-title with-icon-center">
                <Flag size={18} aria-hidden="true" /> {rx(lang, 'flaggedHeading')}
              </h3>
              <span className={`rx-badge ${remainingCount === 0 ? 'rx-badge-good' : 'rx-badge-warn'}`}>
                {remainingCount === 0
                  ? rx(lang, 'flaggedDone')
                  : rx(lang, 'flaggedRemaining', { n: remainingCount })}
              </span>
            </div>

            {/* Duplicate / Unusual Alert */}
            <div className="rx-alert-danger" role="alert">
              <CopyX size={18} aria-hidden="true" />
              <div>
                <p className="strong">{rx(lang, 'dupTitle')}</p>
                <p className="small">{rx(lang, 'dupDesc')}</p>
              </div>
            </div>

            {/* Hairline-divided Flagged Items */}
            <div className="rx-flag-list">
              {draft.medicines
                .filter(
                  (m) =>
                    m.readerComparison ||
                    m.unusualWarning ||
                    m.flags.name !== 'ok' ||
                    m.flags.frequency !== 'ok' ||
                    m.flags.duration === 'uncertain',
                )
                .map((m) => {
                  const resolved = Boolean(m.resolved)
                  return (
                    <article key={m.id} className={`rx-flag-item ${resolved ? 'resolved' : ''}`}>
                      <div className="rx-section-head">
                        <div>
                          <span className="small strong">
                            {m.name} {m.strength} · {m.duration}
                          </span>
                          <h4 className="rx-flag-title">
                            {m.readerComparison ? m.readerComparison.local : `${m.name} (${m.duration})`}
                          </h4>
                        </div>
                        <span className={`rx-badge ${resolved ? 'rx-badge-good' : 'rx-badge-warn'}`}>
                          {resolved ? rx(lang, 'flagVerified') : rx(lang, 'flagUncertain')}
                        </span>
                      </div>

                      {m.readerComparison && (
                        <div className="rx-ocr-compare">
                          <div>
                            <span className="small">Local OCR</span>
                            <p className="font-mono strong">{m.readerComparison.local}</p>
                          </div>
                          <div>
                            <span className="small">Cloud Reader (Gemini · SIMULATED)</span>
                            <p className="font-mono strong rx-teal-text">{m.readerComparison.cloud}</p>
                          </div>
                        </div>
                      )}

                      {m.readerComparison && <p className="small">{m.readerComparison.reason[lang]}</p>}
                      {m.unusualWarning && <p className="small">{m.unusualWarning[lang]}</p>}

                      {m.suggestions && m.suggestions.length > 0 && (
                        <div className="rx-suggestion-chips">
                          {m.suggestions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              className="demo-chip"
                              onClick={() => resolveMedicine(m.id, 'confirm', sug.split(' ')[0])}
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="rx-two-btns">
                        <button
                          type="button"
                          className="big-btn primary"
                          onClick={() => resolveMedicine(m.id, 'confirm')}
                        >
                          <Check size={17} aria-hidden="true" /> {rx(lang, 'confirmItem')}
                        </button>
                        <button
                          type="button"
                          className="big-btn danger"
                          onClick={() => resolveMedicine(m.id, 'unreadable')}
                        >
                          <HelpCircle size={17} aria-hidden="true" /> {rx(lang, 'markUnreadable')}
                        </button>
                      </div>
                    </article>
                  )
                })}
            </div>

            {/* Hairline Section: Prescription Header Details */}
            <div className="rx-divider-section">
              <h3 className="card-title">{rx(lang, 'rxMetaTitle')}</h3>
              <div className="rx-meta-grid">
                <label className="rx-field">
                  <span>{lang === 'te' ? 'డాక్టర్ (Doctor)' : 'Doctor'}</span>
                  <input className="rx-input" value={draft.doctor} onChange={(e) => setDraftField('doctor', e.target.value)} />
                </label>
                <label className="rx-field">
                  <span>{lang === 'te' ? 'క్లినిక్ (Clinic)' : 'Clinic'}</span>
                  <input className="rx-input" value={draft.clinic} onChange={(e) => setDraftField('clinic', e.target.value)} />
                </label>
                <label className="rx-field">
                  <span>{lang === 'te' ? 'తేదీ (Date)' : 'Date'}</span>
                  <input className="rx-input font-mono" value={draft.date} onChange={(e) => setDraftField('date', e.target.value)} />
                </label>
              </div>
            </div>

            {/* Hairline Section: Medicine Fields Editor */}
            {activeMed && (
              <div className="rx-divider-section">
                <div className="rx-section-head">
                  <h3 className="card-title">{rx(lang, 'medEditTitle')}</h3>
                  <div className="rx-med-tabs">
                    {draft.medicines.map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`demo-chip ${m.id === activeMed.id ? 'active' : ''}`}
                        onClick={() => setSelectedMedId(m.id)}
                      >
                        #{idx + 1} {m.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rx-med-fields-grid">
                  <label className="rx-field">
                    <span>{lang === 'te' ? 'మందు పేరు (Medicine)' : 'Medicine name'}</span>
                    <input
                      className="rx-input"
                      value={activeMed.name}
                      onChange={(e) => updateMedicine(activeMed.id, { name: e.target.value, flags: { ...activeMed.flags, name: 'ok' } })}
                    />
                  </label>
                  <label className="rx-field">
                    <span>{lang === 'te' ? 'మోతాదు (Strength)' : 'Strength'}</span>
                    <input
                      className="rx-input font-mono"
                      value={activeMed.strength}
                      onChange={(e) => updateMedicine(activeMed.id, { strength: e.target.value })}
                    />
                  </label>
                  <label className="rx-field">
                    <span>{lang === 'te' ? 'రోజుకు ఎన్నిసార్లు (Frequency)' : 'Frequency'}</span>
                    <input
                      className="rx-input"
                      value={activeMed.frequency}
                      onChange={(e) => updateMedicine(activeMed.id, { frequency: e.target.value })}
                    />
                  </label>
                  <label className="rx-field">
                    <span>{lang === 'te' ? 'భోజన సమయం (Food timing)' : 'Food timing'}</span>
                    <input
                      className="rx-input"
                      value={activeMed.timing[lang]}
                      onChange={(e) =>
                        updateMedicine(activeMed.id, {
                          timing: { ...activeMed.timing, [lang]: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label className="rx-field rx-field-span2">
                    <span>{lang === 'te' ? 'ఎన్ని రోజులు (Duration)' : 'Number of days'}</span>
                    <input
                      className="rx-input"
                      value={activeMed.duration}
                      onChange={(e) => updateMedicine(activeMed.id, { duration: e.target.value })}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Quick Voice/Text Commands + Confirm All */}
            <div className="rx-divider-section rx-confirm-footer">
              <p className="small strong">{rx(lang, 'quickCmdTitle')}</p>
              <div className="rx-cmd-row">
                <button type="button" className="demo-chip" onClick={() => runQuickCommand('confirm')}>
                  Confirm
                </button>
                <button type="button" className="demo-chip" onClick={() => runQuickCommand('confirm')}>
                  సరే
                </button>
                <button type="button" className="demo-chip" onClick={() => runQuickCommand('unreadable')}>
                  Unreadable
                </button>
                <input
                  type="text"
                  className="rx-input rx-cmd-input"
                  value={cmdText}
                  placeholder={lang === 'te' ? 'ఆదేశం టైప్ చేయండి...' : 'Type confirm / unreadable...'}
                  onChange={(e) => setCmdText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCmdInput()}
                />
                <button type="button" className="demo-chip" onClick={handleCmdInput}>
                  <Mic size={14} aria-hidden="true" /> {rx(lang, 'speakCmd')}
                </button>
              </div>

              <div className="rx-confirm-final">
                <p className="small">
                  {remainingCount === 0
                    ? rx(lang, 'confirmAllHint')
                    : lang === 'te'
                      ? `పై ${remainingCount} సందేహాస్పద అంశాలను నిర్ధారించిన తర్వాతే కొనసాగవచ్చు.`
                      : `Review and confirm the ${remainingCount} flagged field(s) above to continue.`}
                </p>
                <BigButton
                  icon={<ShieldCheck size={20} />}
                  label={rx(lang, 'confirmAll')}
                  variant="primary"
                  disabled={remainingCount > 0}
                  testId="rx-confirm-all"
                  onClick={() => {
                    confirmDraft()
                    nav('/prescriptions/scan/confirmed')
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
