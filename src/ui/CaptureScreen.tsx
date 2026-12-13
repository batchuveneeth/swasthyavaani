import { useEffect, useRef, useState } from 'react'
import { BookOpen, Camera, FilePlus2, Image, RotateCcw, TriangleAlert } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import { ApiError, extractPrescriptionFiles, preprocessFiles } from '../prescription/api'
import { interpretReviewAnswer, interpretCaptureCommand } from '../prescription/voiceCommands'
import { useVoiceStep, type RxVoice } from './useVoiceStep'
import { loadStoreConsent, saveStoreConsent } from '../prescription/schedulerClient'
import { BackButton, ListenButton } from './components'
import type { ExtractionResult, PageQuality, RetakeReason } from '../prescription/types'

const RETAKE_TEXT: Record<RetakeReason, 'rxRetakeDark' | 'rxRetakeBlurry' | 'rxRetakeGlare' | 'rxRetakeCropped'> = {
  too_dark: 'rxRetakeDark',
  blurry: 'rxRetakeBlurry',
  glare: 'rxRetakeGlare',
  cropped: 'rxRetakeCropped',
}

export function CaptureScreen({
  lang,
  voice,
  onExtracted,
  onClear,
  onLeave,
  initialFiles = [],
}: {
  lang: Lang
  voice: RxVoice
  onExtracted: (result: ExtractionResult, files: File[]) => void
  /** The photos were thrown away. */
  onClear: () => void
  /** Back from the first step. */
  onLeave: () => void
  initialFiles?: File[]
}) {
  // The photo leaves our own server only if the user ticks the box.
  const [consented, setConsented] = useState(loadStoreConsent)
  const [cloudAllowed, setCloudAllowed] = useState(false)
  const [files, setFiles] = useState<File[]>(initialFiles)
  const [previews, setPreviews] = useState<PageQuality[]>([])
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  /** "Upload" was said: browsers open the photo picker only after a touch, so the whole screen becomes the button. */
  const [picking, setPicking] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop())
    streamRef.current = null
    setCameraOpen(false)
  }

  useEffect(() => stopCamera, [])

  // The picker was closed without choosing a photo
  useEffect(() => {
    const input = fileInputRef.current
    const onCancel = () => setPicking(false)
    input?.addEventListener('cancel', onCancel)
    return () => input?.removeEventListener('cancel', onCancel)
  }, [])

  const pickByVoice = () => {
    stopCamera()
    setErrorMsg(null)
    if (navigator.userActivation?.isActive) fileInputRef.current?.click()
    else setPicking(true)
  }

  const onConsent = (given: boolean) => {
    saveStoreConsent(given)
    setConsented(given)
  }

  useEffect(() => {
    if (cameraOpen && videoRef.current) videoRef.current.srcObject = streamRef.current
  }, [cameraOpen])

  const openCamera = async () => {
    setErrorMsg(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(lang === 'te' ? 'ఈ బ్రౌజర్‌లో కెమెరా అందుబాటులో లేదు.' : 'Camera is not available in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // Small writing needs a sharp photo; without a size browsers give 640x480
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
      })
      streamRef.current = stream
      setCameraOpen(true)
    } catch {
      setErrorMsg(lang === 'te' ? 'కెమెరా అనుమతి లభించలేదు.' : 'Camera permission was denied.')
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return // the camera is still starting
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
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

  // Back from the review: show the same photos again
  const restored = useRef(false)
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    queueMicrotask(() => void runPreprocess(files))
  })

  const onFilesPicked = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return
    const next = [...files, ...Array.from(picked)]
    if (fileInputRef.current) fileInputRef.current.value = '' // allow picking the same photo again
    setPicking(false)
    setFiles(next)
    void runPreprocess(next)
  }

  const onExtract = async (cloud = cloudAllowed) => {
    if (files.length === 0) return
    setBusy(true)
    voice.convo?.say([t(lang, 'rxVReading')])
    setErrorMsg(null)
    try {
      const result = await extractPrescriptionFiles(
        files,
        cloud,
        cloud ? 'auto' : 'local_only',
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
    onClear()
  }

  const retakeReasons = [...new Set(previews.flatMap((p) => p.retake_reasons))]

  const retakeText = retakeReasons.map((r) => t(lang, RETAKE_TEXT[r]))

  const step = picking ? 'pick' : cameraOpen ? 'camera' : files.length > 0 ? 'ready' : consented ? 'start' : 'consent'
  const prompt = { pick: 'rxVPick', consent: 'rxVConsent', camera: 'rxVCamera', start: 'rxVCapture', ready: 'rxVCloud' } as const
  // While busy the key stays the same, so "Reading your prescription" is not cut off
  const [spokenStep, setSpokenStep] = useState<string>(step)
  const nextStep = busy ? spokenStep : `${step}:${files.length}:${errorMsg ?? ''}`
  if (nextStep !== spokenStep) setSpokenStep(nextStep)
  useVoiceStep(
    voice,
    spokenStep,
    [...(errorMsg ? [errorMsg] : []), ...(step === 'ready' ? retakeText : []), t(lang, prompt[step])],
    (text) => {
      if (busy) return true
      if (step === 'consent') {
        const agreed = interpretReviewAnswer(text)?.kind
        if (agreed === 'yes') onConsent(true)
        else if (agreed === 'no') voice.convo?.say([t(lang, 'rxConsentNeeded')])
        else return false
        return true
      }
      const cmd = interpretCaptureCommand(text)
      if (step === 'pick') {
        if (cmd === 'close') setPicking(false)
        else if (cmd === 'photo') {
          setPicking(false)
          void openCamera()
        } else return false
        return true
      }
      if (cmd === 'upload') {
        pickByVoice()
        return true
      }
      if (step === 'ready') {
        if (cmd === 'again') {
          onResetPages()
          return true
        }
        const answer = interpretReviewAnswer(text)?.kind
        if (answer !== 'yes' && answer !== 'no') return false
        setCloudAllowed(answer === 'yes')
        void onExtract(answer === 'yes')
        return true
      }
      if (step === 'camera' && cmd === 'close') stopCamera()
      else if (cmd !== 'photo') return false
      else if (step === 'camera') capturePhoto()
      else void openCamera()
      return true
    },
  )

  return (
    <section className="screen" data-testid="rx-capture-screen">
      {!busy && <BackButton lang={lang} onBack={step === 'pick' ? () => setPicking(false) : step === 'camera' ? stopCamera : step === 'ready' ? onResetPages : onLeave} />}
      <div className="assistant">
        {voice.canSpeak && <ListenButton label={t(lang, 'listenNow')} speaking={voice.speaking} onClick={() => voice.convo?.replay()} />}
        <h2 className="screen-title">{t(lang, 'rxCaptureTitle')}</h2>
      </div>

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

      {picking && (
        <button
          type="button"
          className="pick-overlay"
          onClick={() => {
            voice.convo?.stop()
            fileInputRef.current?.click()
          }}
          data-testid="rx-pick-overlay"
        >
          <Image size={72} aria-hidden="true" />
          <span>{t(lang, 'rxVPick')}</span>
        </button>
      )}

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
        </div>
      )}

      {!cameraOpen && files.length === 0 && (
        <>
          <button type="button" className="home-action home-action-primary" onClick={() => void openCamera()} disabled={!consented} data-testid="rx-camera-btn">
            <Camera size={34} aria-hidden="true" />
            <span>{t(lang, 'rxTakePhoto')}</span>
          </button>
          <button type="button" className="home-action" onClick={() => fileInputRef.current?.click()} disabled={!consented} data-testid="rx-upload-btn">
            <Image size={34} aria-hidden="true" />
            <span>{t(lang, 'rxUploadBtn')}</span>
          </button>
          <label className={`check-row consent-row ${consented ? '' : 'consent-needed'}`}>
            <input type="checkbox" checked={consented} onChange={(e) => onConsent(e.target.checked)} data-testid="rx-consent-store" />
            <span>{t(lang, 'rxConsentStore')}</span>
          </label>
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
              <span>{retakeText.join(' ')}</span>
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
