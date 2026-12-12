import { useState } from 'react'
import { BarChart3, Download, Mic, Trash2 } from 'lucide-react'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import { loadLibrary, loadReminders } from '../../domain/prescriptions/storage'
import { rx } from '../../i18n/prescriptions'
import { BigButton } from '../../ui/components'
import { RxSubNav } from './components/RxChrome'
import { useRx } from './RxContext'

export function RxSettingsPage() {
  const { lang, setLang } = useLang()
  const { showToast } = usePrefs()
  const { settings, patchSettings, deleteAllRx } = useRx()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [mealCmd, setMealCmd] = useState('morning 07:30')
  const [metricsTick, setMetricsTick] = useState(0)

  const applyMealCommand = () => {
    const m = mealCmd.trim().toLowerCase().match(/(morning|afternoon|night)\s+(\d{2}:\d{2})/)
    if (!m) {
      showToast({
        tone: 'error',
        text: lang === 'te' ? 'ఉదా: morning 07:30 అని టైప్ చేయండి' : 'Try format: morning 07:30',
      })
      return
    }
    const slot = m[1] as 'morning' | 'afternoon' | 'night'
    patchSettings({ mealTimes: { ...settings.mealTimes, [slot]: m[2]! } })
    showToast({
      tone: 'success',
      text: lang === 'te' ? `${slot} సమయం ${m[2]} కు మార్చబడింది` : `${slot} updated to ${m[2]}`,
    })
  }

  return (
    <div className="rx-workspace">
      <RxSubNav />

      <section className="screen">
        <h2 className="section-heading">{rx(lang, 'settings')}</h2>

        {/* Group 1: Preferences (Language, Accessibility, Meal Times) */}
        <section className="surface-panel rx-settings-group" aria-label="Preferences">
          <div className="rx-two-col">
            {/* Language */}
            <div className="rx-setting-block">
              <h3 className="card-title">{lang === 'te' ? 'భాష (Language)' : 'Language (Telugu ↔ English)'}</h3>
              <div className="rx-two-btns">
                <button
                  type="button"
                  className={`big-btn ${lang === 'te' ? 'primary' : 'secondary'}`}
                  onClick={() => setLang('te')}
                >
                  తెలుగు (Telugu)
                </button>
                <button
                  type="button"
                  className={`big-btn ${lang === 'en' ? 'primary' : 'secondary'}`}
                  onClick={() => setLang('en')}
                >
                  English
                </button>
              </div>
            </div>

            {/* Accessibility */}
            <div className="rx-setting-block">
              <h3 className="card-title">{lang === 'te' ? 'సౌలభ్యం (Accessibility)' : 'Accessibility'}</h3>
              <div className="rx-inline-setting-row">
                <span className="small strong">{rx(lang, 'textSize')}</span>
                <div className="rx-med-tabs">
                  {(
                    [
                      ['standard', 'Normal'],
                      ['large', 'Large'],
                      ['xlarge', 'XLarge'],
                    ] as const
                  ).map(([sz, label]) => (
                    <button
                      key={sz}
                      type="button"
                      className={`demo-chip ${settings.textSize === sz ? 'active' : ''}`}
                      onClick={() => patchSettings({ textSize: sz })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rx-two-btns rx-toggle-row">
                <label className="rx-check-tile">
                  <span>{lang === 'te' ? 'హై కాంట్రాస్ట్ (High contrast)' : 'High contrast'}</span>
                  <input
                    type="checkbox"
                    checked={settings.highContrast}
                    onChange={(e) => patchSettings({ highContrast: e.target.checked })}
                  />
                </label>
                <label className="rx-check-tile">
                  <span>{lang === 'te' ? 'తక్కువ కదలిక (Reduced motion)' : 'Reduced motion'}</span>
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) => patchSettings({ reducedMotion: e.target.checked })}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Meal Times */}
          <div className="rx-divider-section" aria-label={rx(lang, 'mealTimesTitle')}>
            <h3 className="card-title">{rx(lang, 'mealTimesTitle')}</h3>
            <div className="rx-meta-grid">
              <label className="rx-field">
                <span>{lang === 'te' ? 'ఉదయం (Morning)' : 'Morning'}</span>
                <input
                  type="time"
                  className="rx-input font-mono"
                  value={settings.mealTimes.morning}
                  onChange={(e) => patchSettings({ mealTimes: { ...settings.mealTimes, morning: e.target.value } })}
                />
              </label>
              <label className="rx-field">
                <span>{lang === 'te' ? 'మధ్యాహ్నం (Afternoon)' : 'Afternoon'}</span>
                <input
                  type="time"
                  className="rx-input font-mono"
                  value={settings.mealTimes.afternoon}
                  onChange={(e) => patchSettings({ mealTimes: { ...settings.mealTimes, afternoon: e.target.value } })}
                />
              </label>
              <label className="rx-field">
                <span>{lang === 'te' ? 'రాత్రి (Night)' : 'Night'}</span>
                <input
                  type="time"
                  className="rx-input font-mono"
                  value={settings.mealTimes.night}
                  onChange={(e) => patchSettings({ mealTimes: { ...settings.mealTimes, night: e.target.value } })}
                />
              </label>
            </div>
            <div className="rx-cmd-row">
              <input
                type="text"
                className="rx-input rx-cmd-input font-mono"
                value={mealCmd}
                aria-label="Meal time voice or text command"
                onChange={(e) => setMealCmd(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applyMealCommand()}
              />
              <button type="button" className="big-btn primary" onClick={applyMealCommand}>
                <Mic size={16} aria-hidden="true" /> {lang === 'te' ? 'సెట్ చేయండి' : 'Apply'}
              </button>
            </div>
          </div>
        </section>

        {/* Group 2: Diagnostics & Privacy */}
        <section className="surface-panel rx-settings-group" aria-label="Privacy and metrics">
          {settings.readerMetricsVisible && (
            <div className="rx-setting-block" aria-label={rx(lang, 'readerMetrics')}>
              <div className="rx-section-head">
                <h3 className="card-title">{rx(lang, 'readerMetrics')}</h3>
                <button
                  type="button"
                  className="demo-chip"
                  onClick={() => {
                    setMetricsTick((t) => t + 1)
                    showToast({ tone: 'info', text: 'Simulated metrics refreshed' })
                  }}
                >
                  <BarChart3 size={15} aria-hidden="true" /> Load metrics
                </button>
              </div>
              <div className="rx-metrics-strip">
                <div className="rx-stat">
                  <span className="small">Reader calls</span>
                  <strong className="font-mono rx-stat-val primary">{42 + metricsTick}</strong>
                  <div className="rx-bar">
                    <div className="rx-bar-fill primary" style={{ width: '82%' }} />
                  </div>
                </div>
                <div className="rx-stat">
                  <span className="small">Reader failures</span>
                  <strong className="font-mono rx-stat-val danger">2</strong>
                  <div className="rx-bar">
                    <div className="rx-bar-fill danger" style={{ width: '8%' }} />
                  </div>
                </div>
                <div className="rx-stat">
                  <span className="small">Reader latency</span>
                  <strong className="font-mono rx-stat-val secondary">1.4s</strong>
                  <div className="rx-bar">
                    <div className="rx-bar-fill secondary" style={{ width: '40%' }} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Privacy & Data Management */}
          <div className="rx-divider-section" aria-label="Privacy and data management">
            <h3 className="card-title">{lang === 'te' ? 'గోప్యత & డేటా (Privacy)' : 'Privacy & Data'}</h3>
            <div className="btn-row">
              <BigButton
                icon={<Download size={17} />}
                label={rx(lang, 'exportData')}
                onClick={() => {
                  const payload = { library: loadLibrary(), reminders: loadReminders(), settings }
                  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'swasthyavaani-rx-export.json'
                  a.click()
                  URL.revokeObjectURL(url)
                }}
              />
              {!confirmOpen && (
                <BigButton icon={<Trash2 size={17} />} label={rx(lang, 'deleteAllRx')} variant="danger" onClick={() => setConfirmOpen(true)} />
              )}
            </div>

            {confirmOpen && (
              <div className="rx-delete-confirm" role="alertdialog" aria-labelledby="rx-del-all-title">
                <p id="rx-del-all-title" className="strong">
                  {rx(lang, 'deleteConfirm')}
                </p>
                <div className="btn-row">
                  <BigButton label={lang === 'te' ? 'రద్దు చేయండి' : 'Cancel'} onClick={() => setConfirmOpen(false)} />
                  <BigButton
                    label={lang === 'te' ? 'అవును, అన్నీ తొలగించు' : 'Yes, delete everything'}
                    variant="danger"
                    onClick={() => {
                      deleteAllRx()
                      setConfirmOpen(false)
                      showToast({ tone: 'info', text: lang === 'te' ? 'అన్ని మందుల వివరాలు తొలగించబడ్డాయి' : 'All prescription data deleted' })
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      </section>
    </div>
  )
}
