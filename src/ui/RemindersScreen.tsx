import { useMemo, useState } from 'react'
import { Bell, BellOff, Check, Clock, FastForward, Mic, Send, SkipForward, TriangleAlert, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import {
  applyDemoTimeSkip,
  buildLocalReminderGroups,
  computeLocalSummary,
  interpretReminderAnswer,
  type ClientSettings,
  type LocalReminderGroup,
} from '../prescription/schedulerClient'
import type { ConfirmedPrescription } from '../prescription/types'

export function RemindersScreen({
  lang,
  rx,
  settings,
  canReadAloud,
  voiceAvailable,
  onReadAloud,
  onListenOnce,
}: {
  lang: Lang
  rx: ConfirmedPrescription | null
  settings: ClientSettings
  canReadAloud: boolean
  voiceAvailable: boolean
  onReadAloud: (text: string) => void
  onListenOnce?: () => Promise<string | null>
}) {
  const initial = useMemo(() => {
    if (!rx) return { groups: [] as LocalReminderGroup[], sos: [] }
    return buildLocalReminderGroups(rx, settings.meal_times)
  }, [rx, settings.meal_times])

  const [groups, setGroups] = useState<LocalReminderGroup[]>(initial.groups)
  const [skipHours, setSkipHours] = useState(0)
  const [pushState, setPushState] = useState<'idle' | 'enabled' | 'fallback'>('idle')
  const [liveActive, setLiveActive] = useState(false)
  const [cmdText, setCmdText] = useState('')
  const [sosLoggedCount, setSosLoggedCount] = useState(0)

  const summary = useMemo(() => {
    if (!rx) return null
    return computeLocalSummary(groups, rx, skipHours, settings.refill_lead_days)
  }, [groups, rx, skipHours, settings.refill_lead_days])

  const activeGroup = groups.find((g) => g.status === 'pending' || g.status === 'snoozed') ?? null

  const enablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushState('fallback')
      return
    }
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setPushState('fallback')
        return
      }
      if ('serviceWorker' in navigator) {
        const healthRes = await fetch('/api/health').catch(() => null)
        const health = healthRes && healthRes.ok ? ((await healthRes.json()) as { vapid_public_key?: string }) : null
        if (health?.vapid_public_key) {
          try {
            const reg = await navigator.serviceWorker.ready
            const sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: health.vapid_public_key,
            })
            const json = sub.toJSON()
            await fetch('/api/push/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys ?? {}, user_agent: navigator.userAgent }),
            })
          } catch {
            // Browser push service may be unavailable on local dev; local Notification API still works!
          }
        }
      }
      setPushState('enabled')
      new Notification('SwasthyaVaani · స్వాస్థ్యవాణి', {
        body: lang === 'te' ? 'మందుల రిమైండర్లు ఆన్ చేయబడ్డాయి' : 'Medicine reminders enabled',
      })
    } catch {
      setPushState('fallback')
    }
  }

  const respondGroup = async (groupKey: string, action: 'taken' | 'snooze' | 'skip', source: 'voice' | 'text' | 'tap') => {
    setGroups((prev) =>
      prev.map((g) =>
        g.group_key === groupKey
          ? { ...g, status: action === 'taken' ? 'taken' : action === 'skip' ? 'skipped' : 'snoozed', response_source: source }
          : g,
      ),
    )
    setLiveActive(false)
    setCmdText('')
    if (rx && !rx.is_demo) {
      await fetch(`/api/reminders/${encodeURIComponent(groupKey)}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, source }),
      }).catch(() => undefined)
    }
  }

  const triggerLiveReminder = () => {
    if (!activeGroup) return
    setLiveActive(true)
    const names = activeGroup.medicines.map((m) => m.name).join(', ')
    const spoken =
      lang === 'te'
        ? `ఇప్పుడు ${names} వేసుకునే సమయం. వేసుకున్నారా?`
        : `Time to take ${names}. Did you take it?`
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('SwasthyaVaani · స్వాస్థ్యవాణి', { body: spoken })
      } catch {
        // Ignore if constructor blocked in certain browsers
      }
    }
    if (canReadAloud) onReadAloud(spoken)
  }

  const handleReminderCommand = (raw: string, source: 'voice' | 'text') => {
    if (!activeGroup) return
    const action = interpretReminderAnswer(raw)
    if (action) void respondGroup(activeGroup.group_key, action, source)
  }

  const handleVoiceReminder = async () => {
    if (!onListenOnce) return
    const spoken = await onListenOnce()
    if (spoken) handleReminderCommand(spoken, 'voice')
  }

  const doTimeSkip = async (hours: number) => {
    const nextHours = skipHours + hours
    setSkipHours(nextHours)
    setGroups((prev) => applyDemoTimeSkip(prev, nextHours))
    if (rx && !rx.is_demo) {
      await fetch('/api/demo/time-skip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hours: nextHours }),
      }).catch(() => undefined)
    }
    if (canReadAloud && nextHours >= 72) {
      onReadAloud(t(lang, 'remCourseComplete'))
    }
  }

  if (!rx) {
    return (
      <section className="card" data-testid="reminders-empty">
        <p>{t(lang, 'remNeedConfirm')}</p>
      </section>
    )
  }

  const activeNames = activeGroup ? activeGroup.medicines.map((m) => m.name).join(', ') : ''

  return (
    <section className="screen" data-testid="reminders-screen">
      <div className="card">
        <div className="rx-card-head">
          <h2 className="screen-title">{t(lang, 'remTitle')}</h2>
          <button
            type="button"
            className="pill-btn"
            onClick={() => onReadAloud(`${t(lang, 'remTitle')}. ${t(lang, 'remPushExplain')}`)}
            disabled={!canReadAloud}
          >
            <Volume2 size={15} aria-hidden="true" /> {t(lang, 'readAloud')}
          </button>
        </div>
        <p className="small">{t(lang, 'remPushExplain')}</p>
        <p className="small">{t(lang, 'remPushHonesty')}</p>
        <div className="btn-row">
          <button type="button" className="big-btn primary" onClick={() => void enablePush()} data-testid="enable-reminders-btn">
            <Bell size={18} aria-hidden="true" />
            <span>{t(lang, 'remEnableBtn')}</span>
          </button>
          {activeGroup && (
            <button type="button" className="big-btn secondary" onClick={triggerLiveReminder} data-testid="trigger-live-reminder">
              <Clock size={18} aria-hidden="true" />
              <span>{t(lang, 'remFireDemo')}</span>
            </button>
          )}
        </div>
        {pushState === 'enabled' && (
          <p className="small" data-testid="push-enabled-badge">
            <Bell size={14} aria-hidden="true" /> {t(lang, 'remPushEnabled')}
          </p>
        )}
        {pushState === 'fallback' && (
          <div className="notice notice-info" data-testid="push-fallback-banner">
            <BellOff size={16} aria-hidden="true" />
            <span>{t(lang, 'remInTabFallback')}</span>
          </div>
        )}
      </div>

      {liveActive && activeGroup && (
        <div className="card live-reminder-card" data-testid="live-reminder-card">
          <div className="rx-card-head">
            <h3 className="card-title">
              {lang === 'te' ? `ఇప్పుడు ${activeNames} వేసుకునే సమయం. వేసుకున్నారా?` : `Time for ${activeNames}. Did you take it?`}
            </h3>
            <button
              type="button"
              className="pill-btn"
              onClick={() =>
                onReadAloud(
                  lang === 'te'
                    ? `ఇప్పుడు ${activeNames} వేసుకునే సమయం. వేసుకున్నారా?`
                    : `Time for ${activeNames}. Did you take it?`,
                )
              }
              disabled={!canReadAloud}
            >
              <Volume2 size={15} aria-hidden="true" /> {t(lang, 'readAloud')}
            </button>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="big-btn primary"
              onClick={() => void respondGroup(activeGroup.group_key, 'taken', 'tap')}
              data-testid="rem-taken-btn"
            >
              <Check size={18} aria-hidden="true" /> {t(lang, 'remTaken')}
            </button>
            <button
              type="button"
              className="big-btn secondary"
              onClick={() => void respondGroup(activeGroup.group_key, 'snooze', 'tap')}
              data-testid="rem-snooze-btn"
            >
              <Clock size={18} aria-hidden="true" /> {t(lang, 'remSnooze')}
            </button>
            <button
              type="button"
              className="big-btn ghost"
              onClick={() => void respondGroup(activeGroup.group_key, 'skip', 'tap')}
              data-testid="rem-skip-btn"
            >
              <SkipForward size={18} aria-hidden="true" /> {t(lang, 'remSkip')}
            </button>
          </div>
          <form
            className="step-text-bar"
            onSubmit={(e) => {
              e.preventDefault()
              handleReminderCommand(cmdText, 'text')
            }}
          >
            <input
              type="text"
              className="step-text-input"
              value={cmdText}
              onChange={(e) => setCmdText(e.target.value)}
              placeholder={t(lang, 'remAnswerPlaceholder')}
              data-testid="rem-text-input"
            />
            <button type="submit" className="pill-btn pill-primary" data-testid="rem-text-submit">
              <Send size={14} aria-hidden="true" />
            </button>
            {voiceAvailable && onListenOnce && (
              <button type="button" className="pill-btn" onClick={() => void handleVoiceReminder()} data-testid="rem-voice-btn">
                <Mic size={15} aria-hidden="true" />
              </button>
            )}
          </form>
        </div>
      )}

      {summary && (
        <div className="card" data-testid="adherence-card">
          <h3 className="card-title">{t(lang, 'remAdherenceTitle')}</h3>
          <p data-testid="adherence-stats">
            {t(lang, 'remTaken')}: <strong>{summary.taken}</strong> · {t(lang, 'remMissed')}:{' '}
            <strong>{summary.missed}</strong> · {t(lang, 'remPending')}: <strong>{summary.pending}</strong> ·{' '}
            <strong>{summary.adherence_pct}%</strong>
          </p>
          {summary.missed > 0 && (
            <p className="small warn-text" data-testid="missed-no-double-warn">
              <TriangleAlert size={14} aria-hidden="true" /> {t(lang, 'remNoDoubleUp')}
            </p>
          )}
          {summary.refill_prompts.map((rp) => (
            <div key={rp.medicine_id} className="notice notice-info" data-testid="refill-prompt">
              {rp.medicine_name}: {t(lang, 'remRefillSoon')} ({rp.days_remaining}d)
            </div>
          ))}
          {summary.course_complete && (
            <div className="notice notice-info course-complete-banner" role="status" data-testid="course-complete-banner">
              <strong>{t(lang, 'remCourseComplete')}</strong>
              <button
                type="button"
                className="pill-btn"
                onClick={() => onReadAloud(t(lang, 'remCourseComplete'))}
                disabled={!canReadAloud}
              >
                <Volume2 size={14} aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="btn-row">
            <button type="button" className="pill-btn" onClick={() => void doTimeSkip(24)} data-testid="time-skip-24h">
              <FastForward size={14} aria-hidden="true" /> +24h
            </button>
            <button type="button" className="pill-btn pill-primary" onClick={() => void doTimeSkip(240)} data-testid="time-skip-complete">
              <FastForward size={14} aria-hidden="true" /> {t(lang, 'remTimeSkipEnd')}
            </button>
          </div>
        </div>
      )}

      {initial.sos.length > 0 && (
        <div className="card" data-testid="sos-card">
          <h3 className="card-title">{t(lang, 'remSosTitle')}</h3>
          {initial.sos.map((m) => (
            <div key={m.id} className="rx-card-head">
              <span>
                {m.name} {m.strength}
              </span>
              <button
                type="button"
                className="pill-btn"
                onClick={() => setSosLoggedCount((c) => c + 1)}
                data-testid={`sos-log-${m.id}`}
              >
                {t(lang, 'remSosLog')} ({sosLoggedCount})
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h3 className="card-title">{t(lang, 'remScheduleList')}</h3>
        <ul className="place-list">
          {groups.slice(0, 8).map((g) => (
            <li key={g.group_key} className="rx-card-head" data-testid={`rem-group-${g.group_key}`}>
              <span>
                Day {g.day_index + 1} · {g.local_time_hhmm} — {g.medicines.map((m) => m.name).join(' + ')}
              </span>
              <span className={`rx-badge status-${g.status === 'taken' ? 'agreed' : g.status === 'missed' ? 'flagged' : 'marked_unreadable'}`}>
                {g.status}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
