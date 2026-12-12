import { useState } from 'react'
import {
  AlertTriangle,
  BellPlus,
  BellRing,
  CheckCircle,
  CheckCircle2,
  Clock,
  Info,
  Mic,
  PackagePlus,
  PlusCircle,
  SkipForward,
  Zap,
} from 'lucide-react'
import { useLang } from '../../app/LangContext'
import { usePrefs } from '../../app/PrefsContext'
import { rx } from '../../i18n/prescriptions'
import { BigButton } from '../../ui/components'
import { RxSubNav } from './components/RxChrome'
import { useRx } from './RxContext'

export function RxRemindersPage() {
  const { lang } = useLang()
  const { showToast } = usePrefs()
  const {
    reminders,
    updateReminder,
    addTestReminder,
    timeSkipDemo,
    sosLogs,
    addSosLog,
    settings,
    patchSettings,
  } = useRx()
  const [replyText, setReplyText] = useState('')
  const [sosOpen, setSosOpen] = useState(false)
  const [sosMed, setSosMed] = useState('Paracetamol 650 mg')
  const [sosReason, setSosReason] = useState('')

  const pending = reminders.find((r) => r.status === 'pending')
  const takenCount = reminders.filter((r) => r.status === 'taken').length
  const missedCount = reminders.filter((r) => r.status === 'missed').length
  const pendingCount = reminders.filter((r) => r.status === 'pending' || r.status === 'upcoming').length
  const totalDecided = takenCount + missedCount
  const adherencePct = totalDecided > 0 ? Math.round((takenCount / totalDecided) * 100) : 100

  const handleReplySubmit = () => {
    if (!pending || !replyText.trim()) return
    const v = replyText.trim().toLowerCase()
    if (v.includes('skip') || v.includes('వది')) {
      updateReminder(pending.id, 'skipped')
    } else {
      updateReminder(pending.id, 'taken')
    }
    setReplyText('')
    showToast({
      tone: 'success',
      text: lang === 'te' ? `${pending.medicineName} నమోదైంది` : `${pending.medicineName} updated`,
    })
  }

  return (
    <div className="rx-workspace">
      <RxSubNav />

      <section className="screen">
        {/* Live Reminder Spotlight OR Caught-Up Strip */}
        {pending ? (
          <section className="surface-panel rx-live-reminder" aria-label={rx(lang, 'reminders')}>
            <div className="rx-section-head">
              <span className="rx-badge rx-badge-primary">
                <BellRing size={14} aria-hidden="true" /> {pending.time} · {pending.mealTag[lang]}
              </span>
              <span className="small font-mono">SIMULATED · Demo Mode</span>
            </div>

            <h2 className="rx-live-prompt">{rx(lang, 'liveReminder', { med: pending.medicineName })}</h2>

            <div className="rx-reminder-actions">
              <BigButton
                icon={<CheckCircle2 size={18} />}
                label={rx(lang, 'taken')}
                variant="primary"
                onClick={() => {
                  updateReminder(pending.id, 'taken')
                  showToast({ tone: 'success', text: lang === 'te' ? 'వేసుకున్నట్లు నమోదైంది' : 'Marked as taken' })
                }}
              />
              <BigButton
                icon={<Clock size={18} />}
                label={rx(lang, 'snooze')}
                onClick={() => {
                  showToast({ tone: 'info', text: lang === 'te' ? '15 నిమిషాల తర్వాత గుర్తుచేస్తాము (SIMULATED)' : 'Snoozed for 15 minutes (SIMULATED)' })
                }}
              />
              <BigButton
                icon={<SkipForward size={18} />}
                label={rx(lang, 'skip')}
                onClick={() => updateReminder(pending.id, 'skipped')}
              />
            </div>

            <div className="rx-reminder-reply">
              <button type="button" className="demo-chip active" onClick={() => updateReminder(pending.id, 'taken')}>
                <Mic size={15} aria-hidden="true" />
                <span>{lang === 'te' ? 'వాయిస్‌తో ("వేసుకున్నాను")' : 'Reply by voice ("Taken")'}</span>
              </button>
              <input
                type="text"
                className="rx-input"
                value={replyText}
                placeholder={lang === 'te' ? 'లేదా టైప్ చేయండి: వేసుకున్నాను / Taken' : 'Or type: Taken / Skip'}
                aria-label="Text response to reminder"
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleReplySubmit()}
              />
            </div>
          </section>
        ) : (
          <section className="rx-empty-reminder" aria-label={rx(lang, 'reminders')}>
            <CheckCircle size={24} className="rx-teal-text" aria-hidden="true" />
            <div>
              <h2 className="card-title">
                {reminders.length === 0
                  ? lang === 'te'
                    ? 'ఇంకా మందుల అలారాలు లేవు'
                    : 'No medication reminders scheduled'
                  : lang === 'te'
                    ? 'ఇప్పటికీ పెండింగ్ మందులు లేవు!'
                    : 'All current doses handled!'}
              </h2>
              <p className="small">
                {lang === 'te'
                  ? 'పరీక్ష అలారం పంపి లైవ్ రిమైండర్ ఎలా పనిచేస్తుందో చూడవచ్చు.'
                  : 'You can trigger a test reminder below to preview the live prompt.'}
              </p>
            </div>
          </section>
        )}

        {/* Inline Push Setup & Test Trigger */}
        <section className="rx-notif-strip" aria-label={rx(lang, 'notifTitle')}>
          <div className="rx-section-head">
            <div>
              <h3 className="card-title">{rx(lang, 'notifTitle')}</h3>
              <p className="small">{rx(lang, 'notifDesc')}</p>
            </div>
            <span className={`rx-badge ${settings.pushPermission === 'granted' ? 'rx-badge-good' : 'rx-badge-warn'}`}>
              {settings.pushPermission === 'granted'
                ? lang === 'te'
                  ? 'అనుమతి ఉంది (Granted)'
                  : 'Enabled'
                : lang === 'te'
                  ? 'అనుమతి ఇంకా ఇవ్వలేదు'
                  : 'Not granted'}
            </span>
          </div>

          <div className="rx-notif-controls">
            <p className="small rx-inline-info">
              <Info size={15} aria-hidden="true" /> <span>{rx(lang, 'fallbackBanner')}</span>
            </p>
            <div className="btn-row">
              <BigButton
                icon={<BellPlus size={17} />}
                label={rx(lang, 'enablePush')}
                variant="primary"
                onClick={() => {
                  patchSettings({ pushPermission: 'granted' })
                  showToast({
                    tone: 'success',
                    text: lang === 'te' ? `ప్రతిరోజూ ${settings.mealTimes.morning} కి అలారం సిద్ధం` : `Reminders enabled for ${settings.mealTimes.morning}`,
                  })
                }}
              />
              <BigButton
                icon={<Zap size={17} />}
                label={rx(lang, 'testReminder')}
                onClick={() => {
                  addTestReminder()
                  showToast({ tone: 'info', text: lang === 'te' ? 'లైవ్ పరీక్ష అలారం పంపబడింది' : 'Test live reminder triggered' })
                }}
              />
            </div>
          </div>
        </section>

        {/* Adherence Summary & Inline Safety Guidance */}
        <section className="surface-panel rx-adherence-panel" aria-label={rx(lang, 'adherence')}>
          <div className="rx-section-head">
            <h3 className="card-title">{rx(lang, 'adherence')}</h3>
            <div className="rx-med-tabs">
              <button type="button" className="demo-chip" onClick={() => timeSkipDemo('24h')}>
                +24h (Demo)
              </button>
              <button type="button" className="demo-chip" onClick={() => timeSkipDemo('end')}>
                {lang === 'te' ? 'కోర్సు చివరకు' : 'Time-skip to course end'}
              </button>
            </div>
          </div>

          <div className="rx-stats-strip">
            <div className="rx-stat">
              <span className="small">{lang === 'te' ? 'వేసుకున్నవి (Taken)' : 'Taken'}</span>
              <strong className="font-mono rx-stat-val good">{takenCount}</strong>
            </div>
            <div className="rx-stat">
              <span className="small">{lang === 'te' ? 'మిస్ (Missed)' : 'Missed'}</span>
              <strong className="font-mono rx-stat-val danger">{missedCount}</strong>
            </div>
            <div className="rx-stat">
              <span className="small">{lang === 'te' ? 'పెండింగ్ (Pending)' : 'Pending'}</span>
              <strong className="font-mono rx-stat-val warn">{pendingCount}</strong>
            </div>
            <div className="rx-stat">
              <span className="small">{lang === 'te' ? 'క్రమం (Adherence)' : 'Adherence'}</span>
              <strong className="font-mono rx-stat-val primary">{adherencePct}%</strong>
            </div>
          </div>

          <div className="rx-callout-strip">
            <div className="rx-callout-col warn">
              <p className="strong with-icon-center">
                <AlertTriangle size={15} aria-hidden="true" /> {rx(lang, 'doNotDoubleTitle')}
              </p>
              <p className="small">{rx(lang, 'doNotDoubleBody')}</p>
            </div>
            <div className="rx-callout-col secondary">
              <p className="strong with-icon-center">
                <PackagePlus size={15} aria-hidden="true" /> {rx(lang, 'refillTitle')}
              </p>
              <p className="small">{rx(lang, 'refillBody')}</p>
            </div>
            <div className="rx-callout-col good">
              <p className="strong with-icon-center">
                <CheckCircle size={15} aria-hidden="true" /> {rx(lang, 'courseTitle')}
              </p>
              <p className="small">{rx(lang, 'courseBody')}</p>
            </div>
          </div>
        </section>

        {/* Daily Schedule | As-Needed SOS Log */}
        <section className="surface-panel rx-schedule-panel">
          <div className="rx-split-12">
            <div className="rx-schedule-col" aria-label={rx(lang, 'scheduleTitle')}>
              <h3 className="card-title">{rx(lang, 'scheduleTitle')}</h3>
              {reminders.length === 0 ? (
                <p className="small">{lang === 'te' ? 'మందుల పట్టిక ఖాళీగా ఉంది.' : 'No scheduled doses right now.'}</p>
              ) : (
                <ul className="rx-schedule-list">
                  {reminders.map((r) => (
                    <li key={r.id} className="rx-schedule-row">
                      <div>
                        <span className={`rx-badge rx-status-${r.status}`}>{r.status.toUpperCase()}</span>
                        <p className="strong">{r.medicineName}</p>
                        <p className="small">
                          <span className="font-mono">{r.time}</span> · {r.mealTag[lang]}
                        </p>
                      </div>
                      {r.status === 'pending' && (
                        <button type="button" className="demo-chip active" onClick={() => updateReminder(r.id, 'taken')}>
                          {rx(lang, 'taken')}
                        </button>
                      )}
                      {r.status === 'taken' && <CheckCircle2 size={18} className="rx-ok-text" aria-hidden="true" />}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <aside className="rx-sos-col" aria-label={rx(lang, 'sosTitle')}>
              <div className="rx-section-head">
                <h3 className="card-title">{rx(lang, 'sosTitle')}</h3>
                <span className="rx-badge">As-Needed</span>
              </div>
              <p className="small">{rx(lang, 'sosDesc')}</p>

              <ul className="rx-sos-list">
                {sosLogs.map((s) => (
                  <li key={s.id} className="rx-sos-item">
                    <p className="strong">{s.medicineName}</p>
                    <p className="small font-mono">
                      {s.when} · {s.reason}
                    </p>
                  </li>
                ))}
              </ul>

              {!sosOpen ? (
                <BigButton icon={<PlusCircle size={17} />} label={rx(lang, 'logSos')} onClick={() => setSosOpen(true)} />
              ) : (
                <div className="rx-sos-form">
                  <input
                    type="text"
                    className="rx-input"
                    value={sosMed}
                    aria-label="SOS medicine name"
                    onChange={(e) => setSosMed(e.target.value)}
                  />
                  <input
                    type="text"
                    className="rx-input"
                    value={sosReason}
                    placeholder={lang === 'te' ? 'కారణం (ఉదా: జ్వరం)' : 'Reason (e.g., mild fever)'}
                    aria-label="SOS reason"
                    onChange={(e) => setSosReason(e.target.value)}
                  />
                  <div className="rx-two-btns">
                    <button
                      type="button"
                      className="big-btn primary"
                      onClick={() => {
                        addSosLog(sosMed, sosReason)
                        setSosReason('')
                        setSosOpen(false)
                      }}
                    >
                      {lang === 'te' ? 'నమోదు చేయి' : 'Save log'}
                    </button>
                    <button type="button" className="big-btn secondary" onClick={() => setSosOpen(false)}>
                      {lang === 'te' ? 'రద్దు' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </section>
      </section>
    </div>
  )
}
