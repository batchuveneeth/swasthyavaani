import { useEffect, useState } from 'react'
import { Gauge, Mic, Pause, RotateCcw, ShieldAlert, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import { rx } from '../../i18n/prescriptions'
import { BigButton } from '../../ui/components'
import { RxScanStepper, RxSubNav } from './components/RxChrome'
import { useRx } from './RxContext'

export function RxConfirmedPage() {
  const { lang } = useLang()
  const { showToast } = usePrefs()
  const { confirmed, qa, ask, loadSample } = useRx()
  const [qaText, setQaText] = useState('')
  const [rate, setRate] = useState(1.0)
  const [speaking, setSpeaking] = useState(false)
  const [speakingTarget, setSpeakingTarget] = useState<string | null>(null)
  const [voiceUnavailable, setVoiceUnavailable] = useState(false)

  useEffect(() => {
    if (!confirmed) loadSample()
  }, [confirmed, loadSample])

  const rxData = confirmed
  if (!rxData) return null

  const speakText = (text: string, targetId = 'all') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceUnavailable(true)
      return
    }
    const targetLang = lang === 'te' ? 'te-IN' : 'en-IN'
    const voices = window.speechSynthesis.getVoices()
    // Safety rule: never silently substitute English speech for unavailable Telugu speech
    const hasMatch = voices.length === 0 || voices.some((v) => v.lang.toLowerCase().startsWith(lang))
    if (lang === 'te' && voices.length > 0 && !hasMatch) {
      setVoiceUnavailable(true)
      showToast({
        tone: 'error',
        text: 'ఈ ఫోన్‌లో తెలుగు వాయిస్ అందుబాటులో లేదు. ఇంగ్లీష్ వాయిస్ వినిపించబడదు.',
      })
      return
    }
    setVoiceUnavailable(false)
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = targetLang
    u.rate = rate
    u.onstart = () => {
      setSpeaking(true)
      setSpeakingTarget(targetId)
    }
    u.onend = () => {
      setSpeaking(false)
      setSpeakingTarget(null)
    }
    u.onerror = () => {
      setSpeaking(false)
      setSpeakingTarget(null)
    }
    window.speechSynthesis.speak(u)
  }

  const readAll = () => {
    const lines = rxData.medicines.map(
      (m) => `${m.name} ${m.strength}, ${m.frequency}, ${m.timing[lang]}, ${m.duration}. ${m.explanation[lang]}`,
    )
    speakText(lines.join(' '), 'all')
  }

  const stopAudio = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeaking(false)
    setSpeakingTarget(null)
  }

  const submitQa = (question?: string) => {
    const q = question ?? qaText
    if (!q.trim()) return
    ask(q, lang)
    if (!question) setQaText('')
  }

  const sampleQuestions = [
    lang === 'te' ? 'భోజనం తర్వాత ఏ మందు వేసుకోవాలి?' : 'Which medicine should I take after food?',
    'When should I take Amlodipine?',
    'Can I double my dose if I miss one?',
  ]

  return (
    <div className="rx-workspace">
      <RxSubNav />
      <RxScanStepper step={3} />

      <section className="screen">
        {/* Clean Editorial Header */}
        <div className="rx-confirmed-head">
          <div className="rx-confirmed-meta">
            <span className="rx-badge rx-badge-secondary">
              <Sparkles size={14} aria-hidden="true" /> {rxData.readerLabel[lang]}
            </span>
            <span className="small font-mono">
              {rxData.date} · {rxData.medicines.length} Medicines Verified
            </span>
          </div>
          <h3 className="card-title">
            {rxData.doctor} · {rxData.clinic}
          </h3>
        </div>

        {voiceUnavailable && (
          <div className="voice-note" role="status">
            <VolumeX size={18} aria-hidden="true" />
            <span>
              {lang === 'te'
                ? 'ఈ ఫోన్‌లో తెలుగు వాయిస్ లేదు — దయచేసి చదవండి. ఇంగ్లీష్ వాయిస్ వినిపించబడదు.'
                : 'Speech synthesis is unavailable on this browser. Please read the text below.'}
            </span>
          </div>
        )}

        {/* Inline Audio Playback Strip */}
        <div className="rx-audio-strip">
          <div className="rx-audio-btns">
            <BigButton icon={<Volume2 size={18} />} label={rx(lang, 'readAll')} variant="primary" onClick={readAll} />
            <button type="button" className="demo-chip" onClick={stopAudio} aria-pressed={speaking}>
              <Pause size={15} aria-hidden="true" /> {rx(lang, 'pauseResume')}
            </button>
            <button type="button" className="demo-chip" onClick={readAll}>
              <RotateCcw size={15} aria-hidden="true" /> {rx(lang, 'repeatAudio')}
            </button>
            <button
              type="button"
              className={`demo-chip ${rate <= 0.75 ? 'active' : ''}`}
              onClick={() => setRate(0.7)}
            >
              <Gauge size={15} aria-hidden="true" /> {rx(lang, 'slowerAudio')}
            </button>
          </div>
          <div className="rx-speed-row">
            <label htmlFor="rx-speed-slider" className="small strong">
              {rx(lang, 'speedLabel')}
            </label>
            <input
              id="rx-speed-slider"
              type="range"
              min="0.6"
              max="1.3"
              step="0.1"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
            />
            <span className="font-mono strong">{rate.toFixed(1)}x</span>
          </div>
        </div>

        {/* Verified Medicines Unified 3-Column Panel */}
        <section className="surface-panel rx-med-panel" aria-label={rx(lang, 'medSummaryTitle')}>
          <h3 className="section-heading">{rx(lang, 'medSummaryTitle')}</h3>
          <div className="rx-med-summary-grid">
            {rxData.medicines.map((m) => {
              const isSpoken = speaking && (speakingTarget === 'all' || speakingTarget === m.id)
              return (
                <article key={m.id} className={`rx-med-col ${isSpoken ? 'active-speaking' : ''}`}>
                  <div className="rx-summary-top">
                    <div>
                      <h4 className="rx-med-name">
                        {m.name} {m.strength}
                      </h4>
                      <p className="rx-med-freq">
                        {m.frequency} · {m.duration}
                      </p>
                    </div>
                    <span className="rx-badge">{m.timing[lang]}</span>
                  </div>
                  <div className="rx-med-bilingual">
                    <p className="rx-med-te">{m.explanation.te}</p>
                    <p className="small">{m.explanation.en}</p>
                  </div>
                  <button
                    type="button"
                    className={`demo-chip rx-med-listen ${isSpoken ? 'active' : ''}`}
                    aria-label={`${rx(lang, 'listen')}: ${m.name}`}
                    onClick={() => speakText(`${m.name} ${m.strength}, ${m.timing[lang]}. ${m.explanation[lang]}`, m.id)}
                  >
                    <Volume2 size={15} aria-hidden="true" /> {isSpoken ? (lang === 'te' ? 'వినిపిస్తోంది…' : 'Speaking…') : rx(lang, 'listen')}
                  </button>
                </article>
              )
            })}
          </div>
        </section>

        {/* Ask About Your Prescription (Q&A) */}
        <section className="surface-panel rx-qa-section" aria-label={rx(lang, 'askRx')}>
          <div className="rx-section-head">
            <div>
              <h3 className="card-title">{rx(lang, 'askRx')}</h3>
              <p className="small">{rx(lang, 'askRxSub')}</p>
            </div>
            <span className="rx-badge">
              <Mic size={14} aria-hidden="true" /> {lang === 'te' ? 'వాయిస్ & టెక్స్ట్' : 'Voice & Text'}
            </span>
          </div>

          <div className="rx-qa-chips">
            {sampleQuestions.map((q) => (
              <button key={q} type="button" className="demo-chip" onClick={() => submitQa(q)}>
                {q}
              </button>
            ))}
            <button
              type="button"
              className="demo-chip"
              onClick={() => submitQa(lang === 'te' ? 'ఈ మాత్రను రాత్రి వేసుకోవచ్చా?' : 'Can I take this tablet at night?')}
            >
              {lang === 'te' ? 'ఈ మాత్రను రాత్రి వేసుకోవచ్చా?' : 'Can I take this tablet at night?'}
            </button>
          </div>

          <div className="rx-qa-input">
            <input
              value={qaText}
              placeholder={rx(lang, 'qaPlaceholder')}
              aria-label={rx(lang, 'askRx')}
              onChange={(e) => setQaText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitQa()}
            />
            <button type="button" className="voice-dock-mic" aria-label="Speak" onClick={() => submitQa()}>
              <Mic size={20} aria-hidden="true" />
            </button>
            <BigButton label={lang === 'te' ? 'అడగండి' : 'Ask'} variant="primary" onClick={() => submitQa()} />
          </div>

          {qa.length > 0 && (
            <div className="rx-qa-log">
              {qa.map((m) => (
                <div key={m.id} className={`rx-qa-msg ${m.role} ${m.refusal ? 'refusal' : ''}`}>
                  {m.uncertain && <span className="rx-flag">{rx(lang, 'flagUncertain')}</span>}
                  <p>{m.text}</p>
                  {m.ambiguousMedicines && m.ambiguousMedicines.length > 0 && (
                    <div className="rx-disambig-row">
                      {m.ambiguousMedicines.map((medLabel) => (
                        <button key={medLabel} type="button" className="demo-chip" onClick={() => submitQa(medLabel)}>
                          {medLabel}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Inline Safety Boundary Note */}
          <div className="rx-refusal-box">
            <ShieldAlert size={18} aria-hidden="true" />
            <div>
              <p className="strong">{rx(lang, 'refusalTitle')}</p>
              <p className="small">{rx(lang, 'refusalBody')}</p>
            </div>
          </div>

          <p className="small">{rx(lang, 'qaDisclaimer')}</p>
        </section>
      </section>
    </div>
  )
}
