import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Aperture,
  Camera,
  CheckCircle2,
  Cloud,
  FileCheck2,
  FilePlus,
  FileText,
  FileUp,
  FolderOpen,
  RotateCcw,
  ScanText,
  ShieldCheck,
  Video,
} from 'lucide-react'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import { rx } from '../../i18n/prescriptions'
import { BigButton } from '../../ui/components'
import { RxScanStepper, RxSubNav } from './components/RxChrome'
import { useRx } from './RxContext'

export function RxCapturePage() {
  const { lang } = useLang()
  const { showToast } = usePrefs()
  const nav = useNavigate()
  const location = useLocation()
  const {
    readerMode,
    setReaderMode,
    pages,
    addPage,
    retakePage,
    uploadedImageUrl,
    setUploadedImageUrl,
    draft,
    loadSample,
  } = useRx()
  const fileRef = useRef<HTMLInputElement>(null)
  const [cameraActive, setCameraActive] = useState(false)

  useEffect(() => {
    if ((location.state as { loadSample?: boolean } | null)?.loadSample) {
      loadSample()
      nav(location.pathname, { replace: true, state: {} })
    }
  }, [location.state, location.pathname, loadSample, nav])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setUploadedImageUrl(url)
    addPage(file.name, url)
    loadSample()
    showToast({
      tone: 'success',
      text: lang === 'te' ? `${file.name} లోడ్ చేయబడింది (SIMULATED రీడర్)` : `${file.name} loaded (SIMULATED reader)`,
    })
  }

  const handleCapturePhoto = () => {
    loadSample()
    setCameraActive(true)
    showToast({
      tone: 'success',
      text: lang === 'te' ? 'ఫోటో తీయబడింది (SIMULATED)' : 'Photo captured (SIMULATED)',
    })
  }

  const goVerify = () => {
    if (!draft) loadSample()
    nav('/prescriptions/scan/verify')
  }

  return (
    <div className="rx-workspace">
      <RxSubNav />
      <RxScanStepper step={1} />

      <section className="screen">
        {/* Inline Handwriting Caution + Offline Sample Action */}
        <div className="rx-warning-strip">
          <div className="rx-warning-copy" role="alert">
            <AlertTriangle size={20} className="rx-warning-icon" aria-hidden="true" />
            <div>
              <p className="strong">{rx(lang, 'hwTitle')}</p>
              <p className="small">{rx(lang, 'hwSub')}</p>
            </div>
          </div>
          <button
            type="button"
            className="big-btn secondary-solid"
            onClick={() => {
              loadSample()
              showToast({ tone: 'info', text: lang === 'te' ? 'నమూనా చీటీ లోడ్ అయింది' : 'Sample prescription loaded' })
            }}
          >
            <FileCheck2 size={18} aria-hidden="true" />
            <span>{rx(lang, 'loadSample')}</span>
          </button>
        </div>

        {/* Privacy Mode Selection */}
        <section className="rx-section" aria-label={rx(lang, 'consentHeading')}>
          <div className="rx-section-intro">
            <h3 className="section-heading">{rx(lang, 'consentHeading')}</h3>
            <p className="small">{rx(lang, 'consentSub')}</p>
          </div>

          <div className="consent-grid">
            <button
              type="button"
              aria-pressed={readerMode === 'local'}
              className={`consent-tile ${readerMode === 'local' ? 'consent-tile-yes' : ''}`}
              onClick={() => setReaderMode('local')}
            >
              <div className="consent-tile-head">
                <span className="with-icon-center">
                  <ShieldCheck size={18} aria-hidden="true" /> {rx(lang, 'localOnly')}
                </span>
                {readerMode === 'local' && <span className="rx-badge rx-badge-primary">{rx(lang, 'selected')}</span>}
              </div>
              <p className="small">{rx(lang, 'localDesc')}</p>
            </button>

            <button
              type="button"
              aria-pressed={readerMode === 'cloud'}
              className={`consent-tile ${readerMode === 'cloud' ? 'consent-tile-yes' : ''}`}
              onClick={() => setReaderMode('cloud')}
            >
              <div className="consent-tile-head">
                <span className="with-icon-center">
                  <Cloud size={18} aria-hidden="true" /> {rx(lang, 'cloudReader')}
                </span>
                <span className="rx-badge">
                  {readerMode === 'cloud' ? rx(lang, 'selected') : rx(lang, 'cloudBadge')}
                </span>
              </div>
              <p className="small">{rx(lang, 'cloudDesc')}</p>
            </button>
          </div>
        </section>

        {/* Unified Capture Surface: Upload | Live Camera */}
        <section className="surface-panel rx-capture-panel" aria-label={rx(lang, 'uploadTitle')}>
          <div className="rx-capture-cols">
            <div className="rx-capture-col">
              <div>
                <h3 className="card-title">{rx(lang, 'uploadTitle')}</h3>
                <p className="small">{rx(lang, 'uploadFormats')}</p>
              </div>

              <input ref={fileRef} type="file" accept="image/*,.pdf" className="sr-only" onChange={handleFileChange} />
              <div className="rx-dropzone">
                <FileUp size={28} className="rx-dropzone-icon" aria-hidden="true" />
                <p className="small">{rx(lang, 'dropText')}</p>
                <BigButton icon={<FolderOpen size={18} />} label={rx(lang, 'selectFile')} variant="primary" onClick={() => fileRef.current?.click()} />
              </div>
            </div>

            <div className="rx-capture-col">
              <div className="rx-section-head">
                <div>
                  <h3 className="card-title">{rx(lang, 'camTitle')}</h3>
                  <p className="small">{rx(lang, 'camSub')}</p>
                </div>
                <button type="button" className="demo-chip" onClick={() => setCameraActive((v) => !v)}>
                  <Video size={15} aria-hidden="true" />
                  <span>{rx(lang, 'openCamera')}</span>
                </button>
              </div>

              <div className="rx-camera-preview">
                {uploadedImageUrl ? (
                  <img src={uploadedImageUrl} alt="Captured prescription preview" className="rx-camera-img" />
                ) : (
                  <div className="rx-camera-sim-paper">
                    <span>Rx · Dr. Srinivas Rao</span>
                    <span>Metformin 500mg · 1-0-1</span>
                    <span>Paracetamol 650mg · SOS</span>
                  </div>
                )}
                <div className="rx-camera-frame" aria-hidden="true" />
                <span className="rx-camera-pill">
                  <Aperture size={14} aria-hidden="true" />
                  <span>{cameraActive ? rx(lang, 'livePreview') : rx(lang, 'openCamera')}</span>
                </span>
              </div>

              <BigButton icon={<Camera size={18} />} label={rx(lang, 'capturePhoto')} variant="primary" onClick={handleCapturePhoto} />
            </div>
          </div>

          {/* Hairline-divided Page Quality Strip */}
          <div className="rx-qual-divider" aria-label={rx(lang, 'qualTitle')}>
            <div className="rx-section-head">
              <div>
                <h3 className="card-title">{rx(lang, 'qualTitle')}</h3>
                <p className="small">{rx(lang, 'qualSub')}</p>
              </div>
              <button type="button" className="demo-chip" onClick={() => addPage()}>
                <FilePlus size={15} aria-hidden="true" /> {rx(lang, 'addPage')}
              </button>
            </div>

            <ul className="rx-page-list">
              {pages.map((p) => {
                const good = p.qualityScore >= 75
                return (
                  <li key={p.id} className={good ? '' : 'rx-page-warn'}>
                    <div className="rx-page-thumb" aria-hidden="true">
                      {p.previewUrl ? <img src={p.previewUrl} alt="" className="rx-page-thumb-img" /> : <FileText size={20} />}
                    </div>
                    <div className="rx-page-body">
                      <div className="rx-section-head">
                        <span className="strong">{p.label[lang]}</span>
                        <div className="rx-page-meta-right">
                          <span className={`font-mono rx-score ${good ? 'good' : 'warn'}`}>{p.qualityScore}/100</span>
                          <button type="button" className="demo-chip" onClick={() => retakePage(p.id)}>
                            <RotateCcw size={13} aria-hidden="true" /> {rx(lang, 'retake')}
                          </button>
                        </div>
                      </div>
                      <p className={`small ${good ? 'rx-ok-text' : 'rx-warn-text'}`}>
                        {good && <CheckCircle2 size={14} aria-hidden="true" />} {p.qualityNote[lang]}
                      </p>
                      {p.warnings && p.warnings.length > 0 && (
                        <div className="rx-warn-chips">
                          {p.warnings.map((w) => (
                            <span key={w.en} className="rx-warn-chip">
                              {w[lang]}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>

            <div className="rx-continue-row">
              <BigButton
                icon={<ScanText size={20} />}
                label={rx(lang, 'continueVerify')}
                variant="primary"
                testId="rx-continue-verify"
                onClick={goVerify}
              />
            </div>
          </div>
        </section>
      </section>
    </div>
  )
}
