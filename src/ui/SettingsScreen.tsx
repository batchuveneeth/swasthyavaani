import { useState } from 'react'
import { BarChart3, Download, Mic, Send, Trash2, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import type { ClientSettings } from '../prescription/schedulerClient'

interface ReaderMetricItem {
  reader_id: string
  calls: number
  success_count: number
  failure_count: number
  avg_latency_ms: number
}

export function SettingsScreen({
  lang,
  settings,
  canReadAloud,
  voiceAvailable,
  onToggleLang,
  onUpdateSettings,
  onExportData,
  onDeleteAll,
  onReadAloud,
  onListenOnce,
}: {
  lang: Lang
  settings: ClientSettings
  canReadAloud: boolean
  voiceAvailable: boolean
  onToggleLang: () => void
  onUpdateSettings: (next: ClientSettings) => void
  onExportData: () => void
  onDeleteAll: () => void
  onReadAloud: (text: string) => void
  onListenOnce?: () => Promise<string | null>
}) {
  const [mealCmd, setMealCmd] = useState('')
  const [confirmWipe, setConfirmWipe] = useState(false)
  const [metrics, setMetrics] = useState<ReaderMetricItem[] | null>(null)
  const [wipeInput, setWipeInput] = useState('')

  const applyVoiceOrTextMeal = (raw: string) => {
    const m = /(morning|afternoon|night)\s+(\d{1,2}:\d{2})/i.exec(raw.trim())
    if (m) {
      const slot = m[1]!.toLowerCase() as 'morning' | 'afternoon' | 'night'
      const val = m[2]!.padStart(5, '0')
      onUpdateSettings({ ...settings, meal_times: { ...settings.meal_times, [slot]: val } })
      setMealCmd('')
      return
    }
    if (/(delete everything|wipe all|అన్నీ తొలగించు)/i.test(raw)) {
      setConfirmWipe(true)
    }
  }

  const loadMetrics = async () => {
    try {
      const res = await fetch('/api/admin/metrics')
      if (!res.ok) return
      const body = (await res.json()) as { readers: ReaderMetricItem[] }
      setMetrics(body.readers)
    } catch {
      setMetrics([])
    }
  }

  return (
    <section className="screen" data-testid="settings-screen">
      <div className="card">
        <div className="rx-card-head">
          <h2 className="screen-title">{t(lang, 'setTitle')}</h2>
          <button
            type="button"
            className="pill-btn"
            onClick={() => onReadAloud(t(lang, 'setTitle'))}
            disabled={!canReadAloud}
          >
            <Volume2 size={15} aria-hidden="true" /> {t(lang, 'readAloud')}
          </button>
        </div>

        <div className="rx-field">
          <div className="rx-field-top">
            <span>{t(lang, 'setLang')}</span>
            <button type="button" className="pill-btn" onClick={onToggleLang}>
              {lang === 'te' ? 'తెలుగు → English' : 'English → తెలుగు'}
            </button>
          </div>
        </div>

        <div className="rx-field">
          <div className="rx-field-top">
            <span>{t(lang, 'setTextSize')}</span>
          </div>
          <div className="btn-row">
            {(['normal', 'large', 'xlarge'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                className={`pill-btn ${settings.text_size === sz ? 'pill-primary' : ''}`}
                onClick={() => onUpdateSettings({ ...settings, text_size: sz })}
                data-testid={`set-text-${sz}`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div className="rx-field">
          <div className="btn-row">
            <button
              type="button"
              className={`pill-btn ${settings.high_contrast ? 'pill-primary' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, high_contrast: !settings.high_contrast })}
              data-testid="set-high-contrast"
            >
              {t(lang, 'setHighContrast')}
            </button>
            <button
              type="button"
              className={`pill-btn ${settings.reduced_motion ? 'pill-primary' : ''}`}
              onClick={() => onUpdateSettings({ ...settings, reduced_motion: !settings.reduced_motion })}
              data-testid="set-reduced-motion"
            >
              {t(lang, 'setReducedMotion')}
            </button>
          </div>
        </div>

        <div className="rx-field">
          <div className="rx-field-top">
            <span>{t(lang, 'setReaderMode')}</span>
          </div>
          <select
            value={settings.reader_mode}
            onChange={(e) =>
              onUpdateSettings({ ...settings, reader_mode: e.target.value as ClientSettings['reader_mode'] })
            }
            data-testid="set-reader-mode"
          >
            <option value="auto">Auto (Primary + Fallback)</option>
            <option value="local_only">Local only (No cloud)</option>
            <option value="gemini">Gemini Vision</option>
            <option value="ollama">Ollama Local VLM</option>
            <option value="paddle">PaddleOCR</option>
            <option value="tesseract">Tesseract OCR</option>
          </select>
        </div>

        <div className="rx-field" data-testid="meal-times-editor">
          <div className="rx-field-top">
            <span>{t(lang, 'setMealTimes')}</span>
          </div>
          <div className="rx-field-edit">
            <label>
              AM{' '}
              <input
                type="time"
                value={settings.meal_times.morning}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, meal_times: { ...settings.meal_times, morning: e.target.value } })
                }
                data-testid="meal-morning"
              />
            </label>
            <label>
              PM{' '}
              <input
                type="time"
                value={settings.meal_times.afternoon}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, meal_times: { ...settings.meal_times, afternoon: e.target.value } })
                }
              />
            </label>
            <label>
              Night{' '}
              <input
                type="time"
                value={settings.meal_times.night}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, meal_times: { ...settings.meal_times, night: e.target.value } })
                }
              />
            </label>
          </div>
          <form
            className="step-text-bar"
            onSubmit={(e) => {
              e.preventDefault()
              applyVoiceOrTextMeal(mealCmd)
            }}
          >
            <input
              type="text"
              className="step-text-input"
              value={mealCmd}
              onChange={(e) => setMealCmd(e.target.value)}
              placeholder='e.g. "morning 07:30"'
              data-testid="meal-cmd-input"
            />
            <button type="submit" className="pill-btn pill-primary">
              <Send size={14} aria-hidden="true" />
            </button>
            {voiceAvailable && onListenOnce && (
              <button
                type="button"
                className="pill-btn"
                onClick={() => void onListenOnce().then((s) => s && applyVoiceOrTextMeal(s))}
              >
                <Mic size={14} aria-hidden="true" />
              </button>
            )}
          </form>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">{t(lang, 'setPrivacyTitle')}</h3>
        <div className="btn-row">
          <button type="button" className="big-btn secondary" onClick={onExportData} data-testid="export-data-btn">
            <Download size={18} aria-hidden="true" />
            <span>{t(lang, 'setExportData')}</span>
          </button>
          <button type="button" className="big-btn danger" onClick={() => setConfirmWipe(true)} data-testid="wipe-all-btn">
            <Trash2 size={18} aria-hidden="true" />
            <span>{t(lang, 'setDeleteEverything')}</span>
          </button>
        </div>

        {confirmWipe && (
          <div className="notice notice-error" data-testid="wipe-confirm-box">
            <span>{t(lang, 'setWipeConfirmPrompt')}</span>
            <input
              type="text"
              className="step-text-input"
              value={wipeInput}
              onChange={(e) => setWipeInput(e.target.value)}
              placeholder="DELETE / అవును"
              data-testid="wipe-confirm-input"
            />
            <button
              type="button"
              className="pill-btn pill-primary"
              onClick={() => {
                if (!wipeInput || /^(yes|delete|అవును|సరే)$/i.test(wipeInput.trim())) {
                  onDeleteAll()
                  setConfirmWipe(false)
                  setWipeInput('')
                }
              }}
              data-testid="wipe-confirm-btn"
            >
              {t(lang, 'yes')}
            </button>
          </div>
        )}
      </div>

      <div className="card" data-testid="admin-metrics-card">
        <div className="rx-card-head">
          <h3 className="card-title with-icon">
            <BarChart3 size={18} aria-hidden="true" /> {t(lang, 'setAdminMetrics')}
          </h3>
          <button type="button" className="pill-btn" onClick={() => void loadMetrics()} data-testid="load-metrics-btn">
            {t(lang, 'setLoadMetrics')}
          </button>
        </div>
        {metrics && (
          <ul className="place-list">
            {metrics.length === 0 ? (
              <li>No reader metrics recorded yet.</li>
            ) : (
              metrics.map((m) => (
                <li key={m.reader_id}>
                  {m.reader_id}: {m.calls} calls · {m.success_count} ok · {m.failure_count} fail · {m.avg_latency_ms} ms
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </section>
  )
}
