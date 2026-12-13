import { useEffect, useRef, useState } from 'react'
import { BookOpen, Camera, FilePlus2, Image, RotateCcw, TriangleAlert, Volume2, X } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { ApiError, extractPrescriptionFiles, preprocessFiles } from '../prescription/api'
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
  // The photo leaves our own server only if the user ticks the box.
  const [cloudAllowed, setCloudAllowed] = useState(false)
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
    if (fileInputRef.current) fileInputRef.current.value = '' // allow picking the same photo again
    setFiles(next)
    void runPreprocess(next)
  }

  const onExtract = async () => {
    if (files.length === 0) return
    setBusy(true)
    setErrorMsg(null)
    try {
      const result = await extractPrescriptionFiles(
        files,
        cloudAllowed,
        cloudAllowed ? 'auto' : 'local_only',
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

  const retakeReasons = [...new Set(previews.flatMap((p) => p.retake_reasons))]

  return (
    <section className="screen" data-testid="rx-capture-screen">
      <h2 className="screen-title">{t(lang, 'rxCaptureTitle')}</h2>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-label={t(lang, 'rxUploadBtn')}
        onChange={(e) => onFilesPicked(e.target.files)}
        data-testid="rx-file-input"
      />

      {errorMsg && (
        <div className="notice notice-error" role="alert" data-testid="rx-error">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {cameraOpen && (
        <div className="camera-box">
          <video ref={videoRef} autoPlay playsInline className="camera-video" />
          <button type="button" className="big-btn primary" onClick={capturePhoto} data-testid="rx-capture-photo">
            <Camera size={22} aria-hidden="true" />
            <span>{t(lang, 'rxTakePhoto')}</span>
          </button>
          <button type="button" className="big-btn ghost" onClick={stopCamera}>
            <X size={20} aria-hidden="true" />
            <span>{t(lang, 'close')}</span>
          </button>
        </div>
      )}

      {!cameraOpen && files.length === 0 && (
        <>
          <button type="button" className="home-action home-action-primary" onClick={() => void openCamera()} data-testid="rx-camera-btn">
            <Camera size={34} aria-hidden="true" />
            <span>{t(lang, 'rxTakePhoto')}</span>
          </button>
          <button type="button" className="home-action" onClick={() => fileInputRef.current?.click()} data-testid="rx-upload-btn">
            <Image size={34} aria-hidden="true" />
            <span>{t(lang, 'rxUploadBtn')}</span>
          </button>
          {canReadAloud && (
            <button
              type="button"
              className="big-btn ghost"
              onClick={() => onReadAloud(t(lang, 'rxCaptureSpoken'))}
              data-testid="rx-capture-read"
            >
              <Volume2 size={20} aria-hidden="true" />
              <span>{t(lang, 'listenNow')}</span>
            </button>
          )}
        </>
      )}

      {!cameraOpen && files.length > 0 && (
        <>
          <div className="rx-photos" data-testid="rx-quality-list">
            {previews.map(
              (p) =>
                p.preview_data_url && (
                  <img key={p.page_index} src={p.preview_data_url} alt={`${t(lang, 'rxPage')} ${p.page_index + 1}`} className="rx-photo" />
                ),
            )}
          </div>
          {retakeReasons.length > 0 && (
            <div className="notice notice-error" role="status" data-testid="retake-reasons">
              <TriangleAlert size={20} aria-hidden="true" />
              <span>{retakeReasons.map((r) => t(lang, RETAKE_TEXT[r])).join(' ')}</span>
            </div>
          )}
          <label className="check-row">
            <input type="checkbox" checked={cloudAllowed} onChange={(e) => setCloudAllowed(e.target.checked)} data-testid="rx-consent-cloud" />
            <span>{t(lang, 'rxConsentCloud')}</span>
          </label>
          <button type="button" className="big-btn primary" onClick={() => void onExtract()} disabled={busy} data-testid="rx-extract-btn">
            <BookOpen size={22} aria-hidden="true" />
            <span>{busy ? t(lang, 'aiThinking') : t(lang, 'rxExtractBtn')}</span>
          </button>
          <div className="btn-row">
            <button type="button" className="big-btn ghost" onClick={onResetPages} disabled={busy}>
              <RotateCcw size={18} aria-hidden="true" />
              <span>{t(lang, 'rxRetake')}</span>
            </button>
            <button type="button" className="big-btn ghost" onClick={() => fileInputRef.current?.click()} disabled={busy}>
              <FilePlus2 size={18} aria-hidden="true" />
              <span>{t(lang, 'rxAddPage')}</span>
            </button>
          </div>
        </>
      )}
    </section>
  )
}
