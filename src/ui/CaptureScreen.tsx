import { useEffect, useRef, useState } from 'react'
import { Camera, Clapperboard, FilePlus2, RotateCcw, ShieldCheck, Sparkles, TriangleAlert, Upload, Volume2, X } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { ApiError, extractPrescriptionFiles, preprocessFiles } from '../prescription/api'
import { createDemoExtraction } from '../prescription/demoFixtures'
import type { ExtractionResult, PageQuality, RetakeReason } from '../prescription/types'

const RETAKE_TEXT: Record<RetakeReason, 'rxRetakeDark' | 'rxRetakeBlurry' | 'rxRetakeGlare' | 'rxRetakeCropped'> = {
  too_dark: 'rxRetakeDark',
  blurry: 'rxRetakeBlurry',
  glare: 'rxRetakeGlare',
  cropped: 'rxRetakeCropped',
}

export function CaptureScreen({
  lang,
  canReadAloud,
  onReadAloud,
  onExtracted,
  initialFiles = [],
}: {
  lang: Lang
  canReadAloud: boolean
  onReadAloud: (text: string) => void
  onExtracted: (result: ExtractionResult, files: File[]) => void
  initialFiles?: File[]
}) {
  const [consentChoice, setConsentChoice] = useState<'local' | 'cloud' | null>(null)
  const [files, setFiles] = useState<File[]>(initialFiles)
  const [previews, setPreviews] = useState<PageQuality[]>([])
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop())
    streamRef.current = null
    setCameraOpen(false)
  }

  useEffect(() => stopCamera, [])

  const openCamera = async () => {
    setErrorMsg(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(lang === 'te' ? 'ఈ బ్రౌజర్‌లో కెమెరా అందుబాటులో లేదు.' : 'Camera is not available in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setCameraOpen(true)
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream
      })
    } catch {
      setErrorMsg(lang === 'te' ? 'కెమెరా అనుమతి లభించలేదు.' : 'Camera permission was denied.')
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const f = new File([blob], `camera_page_${files.length + 1}.png`, { type: 'image/png' })
        const next = [...files, f]
        setFiles(next)
        stopCamera()
        void runPreprocess(next)
      },
      'image/png',
      0.95,
    )
  }

  const runPreprocess = async (targetFiles: File[]) => {
    if (targetFiles.length === 0) return
    setBusy(true)
    setErrorMsg(null)
    try {
      const res = await preprocessFiles(targetFiles)
      setPreviews(res.pages)
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.forLang(lang) : String(err))
    } finally {
      setBusy(false)
    }
  }

  const onFilesPicked = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return
    const next = [...files, ...Array.from(picked)]
    setFiles(next)
    void runPreprocess(next)
  }

  const onExtract = async () => {
    if (files.length === 0 || consentChoice === null) return
    setBusy(true)
    setErrorMsg(null)
    try {
      const result = await extractPrescriptionFiles(
        files,
        consentChoice === 'cloud',
        consentChoice === 'local' ? 'local_only' : 'auto',
      )
      onExtracted(result, files)
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.forLang(lang) : String(err))
    } finally {
      setBusy(false)
    }
  }

  const onResetPages = () => {
    setFiles([])
    setPreviews([])
    setErrorMsg(null)
  }

  return (
    <section className="screen" data-testid="rx-capture-screen">
      <div className="card">
        <div className="rx-card-head">
          <h2 className="screen-title">{t(lang, 'rxConsentTitle')}</h2>
          <button
            type="button"
            className="pill-btn"
            onClick={() => onReadAloud(`${t(lang, 'rxConsentTitle')}. ${t(lang, 'rxConsentBody')}`)}
            disabled={!canReadAloud}
            data-testid="rx-consent-read"
          >
            <Volume2 size={15} aria-hidden="true" />
            <span>{t(lang, 'readAloud')}</span>
          </button>
        </div>
        <p>{t(lang, 'rxConsentBody')}</p>
        <div className="tile-row">
          <button
            type="button"
            className={`tile ${consentChoice === 'local' ? 'tone-good active-choice' : 'tone-neutral'}`}
            onClick={() => setConsentChoice('local')}
            data-testid="rx-consent-local"
          >
            <ShieldCheck size={24} aria-hidden="true" />
            <span className="tile-label">{t(lang, 'rxConsentLocal')}</span>
          </button>
          <button
            type="button"
            className={`tile ${consentChoice === 'cloud' ? 'tone-primary active-choice' : 'tone-neutral'}`}
            onClick={() => setConsentChoice('cloud')}
            data-testid="rx-consent-cloud"
          >
            <Sparkles size={24} aria-hidden="true" />
            <span className="tile-label">{t(lang, 'rxConsentCloud')}</span>
          </button>
        </div>
        <p className="small warn-text" data-testid="rx-handwriting-warning">
          <TriangleAlert size={15} aria-hidden="true" /> {t(lang, 'rxHandwritingWarn')}
        </p>
      </div>

      {consentChoice !== null && (
        <div className="card" data-testid="rx-upload-controls">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            onChange={(e) => onFilesPicked(e.target.files)}
            data-testid="rx-file-input"
          />
          <div className="btn-row">
            <button
              type="button"
              className="big-btn primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              data-testid="rx-upload-btn"
            >
              <Upload size={20} aria-hidden="true" />
              <span>{files.length > 0 ? t(lang, 'rxAddPage') : t(lang, 'rxUploadBtn')}</span>
            </button>
            <button
              type="button"
              className="big-btn secondary"
              onClick={() => (cameraOpen ? stopCamera() : void openCamera())}
              disabled={busy}
              data-testid="rx-camera-btn"
            >
              <Camera size={20} aria-hidden="true" />
              <span>{cameraOpen ? t(lang, 'rxCloseCamera') : t(lang, 'rxCameraBtn')}</span>
            </button>
          </div>

          {cameraOpen && (
            <div className="camera-box">
              <video ref={videoRef} autoPlay playsInline className="camera-video" />
              <div className="btn-row">
                <button type="button" className="big-btn primary" onClick={capturePhoto} data-testid="rx-capture-photo">
                  <Camera size={20} aria-hidden="true" />
                  <span>{t(lang, 'rxTakePhoto')}</span>
                </button>
                <button type="button" className="big-btn ghost" onClick={stopCamera}>
                  <X size={20} aria-hidden="true" />
                  <span>{t(lang, 'rxCloseCamera')}</span>
                </button>
              </div>
            </div>
          )}

          {previews.length > 0 && (
            <div className="rx-previews" data-testid="rx-quality-list">
              {previews.map((p) => (
                <div key={p.page_index} className="rx-preview-card">
                  {p.preview_data_url && <img src={p.preview_data_url} alt={`Page ${p.page_index + 1}`} className="rx-thumb" />}
                  <div className="rx-preview-meta">
                    <strong>
                      Page {p.page_index + 1} · {t(lang, 'rxQualityScore')} {Math.round(p.quality_score * 100)}%
                    </strong>
                    {p.retake_reasons.length > 0 && (
                      <ul className="retake-list" data-testid={`retake-reasons-${p.page_index}`}>
                        {p.retake_reasons.map((r) => (
                          <li key={r}>
                            <TriangleAlert size={14} aria-hidden="true" /> {t(lang, RETAKE_TEXT[r])}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
              <div className="btn-row">
                <button type="button" className="big-btn ghost" onClick={onResetPages} disabled={busy}>
                  <RotateCcw size={18} aria-hidden="true" />
                  <span>{t(lang, 'rxRetake')}</span>
                </button>
                <button type="button" className="big-btn secondary" onClick={() => fileInputRef.current?.click()} disabled={busy}>
                  <FilePlus2 size={18} aria-hidden="true" />
                  <span>{t(lang, 'rxAddPage')}</span>
                </button>
                <button type="button" className="big-btn primary" onClick={() => void onExtract()} disabled={busy} data-testid="rx-extract-btn">
                  <Sparkles size={18} aria-hidden="true" />
                  <span>{busy ? '…' : t(lang, 'rxExtractBtn')}</span>
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="notice notice-error" role="alert" data-testid="rx-error">
              <TriangleAlert size={18} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <button
          type="button"
          className="big-btn secondary"
          onClick={() => onExtracted(createDemoExtraction(), [])}
          data-testid="rx-load-demo"
        >
          <Clapperboard size={20} aria-hidden="true" />
          <span>{t(lang, 'rxDemoSample')}</span>
        </button>
      </div>
    </section>
  )
}
