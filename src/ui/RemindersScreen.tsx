import { useMemo, useState } from 'react'
import { Bell, BellOff, Check, Clock, FastForward, Mic, SkipForward, TriangleAlert, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { NOTICES, t } from '../i18n/strings'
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
  rx: ConfirmedPrescription
  settings: ClientSettings
  canReadAloud: boolean
  voiceAvailable: boolean
  onReadAloud: (text: string) => void
  onListenOnce?: () => Promise<string | null>
}) {
  const initial = useMemo(() => {
    return buildLocalReminderGroups(rx, settings.meal_times)
  }, [rx, settings.meal_times])

  const [groups, setGroups] = useState<LocalReminderGroup[]>(initial.groups)
  const [skipHours, setSkipHours] = useState(0)
  const [pushState, setPushState] = useState<'idle' | 'enabled' | 'fallback'>('idle')
  const [voiceMissed, setVoiceMissed] = useState(false)
  const [sosLoggedCount, setSosLoggedCount] = useState(0)

  const summary = useMemo(() => {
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

  const respondGroup = async (groupKey: string, action: 'taken' | 'snooze' | 'skip', source: 'voice' | 'tap') => {
    setVoiceMissed(false)
    setGroups((prev) =>
      prev.map((g) =>
        g.group_key === groupKey
          ? { ...g, status: action === 'taken' ? 'taken' : action === 'skip' ? 'skipped' : 'snoozed', response_source: source }
          : g,
      ),
    )
    if (!rx.is_demo) {
      await fetch(`/api/reminders/${encodeURIComponent(groupKey)}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, source }),
      }).catch(() => undefined)
    }
  }

  const triggerLiveReminder = () => {
    if (!activeGroup) return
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

  const handleVoiceReminder = async () => {
    if (!onListenOnce || !activeGroup) return
    const spoken = await onListenOnce()
    const action = spoken ? interpretReminderAnswer(spoken) : null
    if (action) void respondGroup(activeGroup.group_key, action, 'voice')
    else setVoiceMissed(true)
  }

  const doTimeSkip = async (hours: number) => {
    const nextHours = skipHours + hours
    setSkipHours(nextHours)
    setGroups((prev) => applyDemoTimeSkip(prev, nextHours))
    if (!rx.is_demo) {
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

  const statusLabel = (g: LocalReminderGroup) =>
    t(lang, ({ pending: 'remPending', snoozed: 'remLater', taken: 'remTaken', skipped: 'remSkipped', missed: 'remMissed' } as const)[g.status])
  const dayLabel = (g: LocalReminderGroup) => `${t(lang, 'remDay')} ${g.day_index + 1} · ${g.local_time_hhmm}`
  const names = (g: LocalReminderGroup) => g.medicines.map((m) => m.name).join(', ')
  // Start the list at the next dose, so an old schedule never hides what is due.
  const from = activeGroup ? groups.indexOf(activeGroup) : Math.max(0, groups.length - 4)

  return (
    <section className="screen" data-testid="reminders-screen">
      <h2 className="screen-title">{t(lang, 'remTitle')}</h2>

      {activeGroup && (
        <div className="card live-reminder-card" data-testid="live-reminder-card">
          <p className="small">{dayLabel(activeGroup)}</p>
          <h3 className="card-title">
            {names(activeGroup)} — {t(lang, 'remAsk')}
          </h3>
          <button
            type="button"
            className="big-btn primary"
            onClick={() => void respondGroup(activeGroup.group_key, 'taken', 'tap')}
            data-testid="rem-taken-btn"
          >
            <Check size={22} aria-hidden="true" /> {t(lang, 'remTaken')}
          </button>
          <div className="btn-row">
            <button
              type="button"
              className="big-btn secondary"
              onClick={() => void respondGroup(activeGroup.group_key, 'snooze', 'tap')}
              data-testid="rem-snooze-btn"
            >
              <Clock size={18} aria-hidden="true" /> {t(lang, 'remLater')}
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
          {voiceAvailable && onListenOnce && (
            <button type="button" className="big-btn ghost" onClick={() => void handleVoiceReminder()} data-testid="rem-voice-btn">
              <Mic size={20} aria-hidden="true" /> {t(lang, 'micSpeak')}
            </button>
          )}
          {voiceMissed && (
            <p className="small warn-text" role="status">
              {NOTICES.reask[lang]}
            </p>
          )}
        </div>
      )}

      {summary.missed > 0 && (
        <p className="notice notice-error" data-testid="missed-no-double-warn">
          <TriangleAlert size={20} aria-hidden="true" /> <span>{t(lang, 'remNoDoubleUp')}</span>
        </p>
      )}
      {summary.refill_prompts.map((rp) => (
        <div key={rp.medicine_id} className="notice notice-info" data-testid="refill-prompt">
          {rp.medicine_name}: {t(lang, 'remRefillSoon')}
        </div>
      ))}
      {summary.course_complete && (
        <div className="notice notice-info course-complete-banner" role="status" data-testid="course-complete-banner">
          <strong>{t(lang, 'remCourseComplete')}</strong>
          {canReadAloud && (
            <button type="button" className="pill-btn" onClick={() => onReadAloud(t(lang, 'remCourseComplete'))} aria-label={t(lang, 'listenNow')}>
              <Volume2 size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {pushState === 'idle' && (
        <button type="button" className="big-btn secondary" onClick={() => void enablePush()} data-testid="enable-reminders-btn">
          <Bell size={20} aria-hidden="true" />
          <span>{t(lang, 'remEnableBtn')}</span>
        </button>
      )}
      {pushState === 'enabled' && (
        <p className="notice notice-info" role="status" data-testid="push-enabled-badge">
          <Bell size={20} aria-hidden="true" /> <span>{t(lang, 'remPushEnabled')}</span>
        </p>
      )}
      {pushState === 'fallback' && (
        <p className="notice notice-error" role="status" data-testid="push-fallback-banner">
          <BellOff size={20} aria-hidden="true" /> <span>{t(lang, 'remInTabFallback')}</span>
        </p>
      )}

      {initial.sos.length > 0 && (
        <div className="card" data-testid="sos-card">
          <h3 className="card-title">{t(lang, 'remSosTitle')}</h3>
          {initial.sos.map((m) => (
            <div key={m.id} className="rx-card-head">
              <span>
                {m.name} {m.strength}
              </span>
              <button type="button" className="pill-btn" onClick={() => setSosLoggedCount((c) => c + 1)} data-testid={`sos-log-${m.id}`}>
                {t(lang, 'remTaken')} ({sosLoggedCount})
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <p data-testid="adherence-stats">
          {t(lang, 'remTaken')}: <strong>{summary.taken}</strong> · {t(lang, 'remMissed')}: <strong>{summary.missed}</strong>
        </p>
        <ul className="dose-list">
          {groups.slice(from, from + 4).map((g) => (
            <li key={g.group_key} data-testid={`rem-group-${g.group_key}`}>
              <span>
                {dayLabel(g)}
                <br />
                <strong>{names(g)}</strong>
              </span>
              <span className={`rx-badge status-${g.status === 'taken' ? 'agreed' : g.status === 'missed' ? 'flagged' : 'marked_unreadable'}`}>
                {statusLabel(g)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {rx.is_demo && (
        <div className="btn-row demo-controls">
          {activeGroup && (
            <button type="button" className="pill-btn" onClick={triggerLiveReminder} data-testid="trigger-live-reminder">
              <Clock size={14} aria-hidden="true" /> {t(lang, 'remFireDemo')}
            </button>
          )}
          <button type="button" className="pill-btn" onClick={() => void doTimeSkip(240)} data-testid="time-skip-complete">
            <FastForward size={14} aria-hidden="true" /> {t(lang, 'remTimeSkipEnd')}
          </button>
        </div>
      )}
    </section>
  )
}
