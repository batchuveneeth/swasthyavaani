import { useEffect, useMemo, useState } from 'react'
import { Bell, BellOff, Check, Clock, FastForward, SkipForward, TriangleAlert, Volume2 } from 'lucide-react'
import type { Lang } from '../domain/types'
import { t } from '../i18n/strings'
import {
  applyDemoTimeSkip,
  buildLocalReminderGroups,
  computeLocalSummary,
  doseDueAt,
  interpretReminderAnswer,
  loadReminderLog,
  saveReminderLog,
  type ClientSettings,
  type LocalReminderGroup,
} from '../prescription/schedulerClient'
import { timePhrase } from '../prescription/readAloud'
import { isReplayCommand } from '../domain/answers'
import type { ConfirmedPrescription } from '../prescription/types'
import { ListenButton } from './components'
import { useVoiceStep, type RxVoice } from './useVoiceStep'

export function RemindersScreen({
  lang,
  rx,
  settings,
  voice,
}: {
  lang: Lang
  rx: ConfirmedPrescription
  settings: ClientSettings
  voice: RxVoice
}) {
  const initial = useMemo(() => {
    return buildLocalReminderGroups(rx, settings.meal_times)
  }, [rx, settings.meal_times])

  // The sample prescription has no real clock; its first dose is simply asked about.
  const live = !rx.is_demo
  const [log] = useState(() => loadReminderLog(rx))
  const [now, setNow] = useState(() => Date.now())
  const [snoozedUntil, setSnoozedUntil] = useState<Record<string, number>>({})
  const [rawGroups, setGroups] = useState<LocalReminderGroup[]>(() =>
    live
      ? initial.groups
          .filter((g) => doseDueAt(g, log.start) >= new Date(log.start).getTime())
          .map((g) => ({ ...g, status: log.status[g.group_key] ?? g.status }))
      : initial.groups,
  )
  const dueAt = (g: LocalReminderGroup) => snoozedUntil[g.group_key] ?? doseDueAt(g, log.start)
  const groups = rawGroups.map((g) =>
    live && (g.status === 'pending' || g.status === 'snoozed') && now > dueAt(g) + settings.missed_window_minutes * 60_000
      ? { ...g, status: 'missed' as const }
      : g,
  )

  useEffect(() => {
    if (!live) return
    const timer = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(timer)
  }, [live])

  useEffect(() => {
    if (live) saveReminderLog(rx, { start: log.start, status: Object.fromEntries(rawGroups.map((g) => [g.group_key, g.status])) })
  }, [live, rx, log, rawGroups])
  const [skipHours, setSkipHours] = useState(0)
  const [pushState, setPushState] = useState<'idle' | 'enabled' | 'fallback'>('idle')
  const [answered, setAnswered] = useState(0)
  const [sosCounts, setSosCounts] = useState<Record<string, number>>({})

  const summary = computeLocalSummary(groups, rx, skipHours, settings.refill_lead_days)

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
    setAnswered((n) => n + 1)
    if (action === 'snooze') setSnoozedUntil((prev) => ({ ...prev, [groupKey]: Date.now() + 15 * 60_000 }))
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
    voice.convo?.say([spoken])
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
  }

  const statusLabel = (g: LocalReminderGroup) =>
    t(lang, ({ pending: 'remPending', snoozed: 'remLater', taken: 'remTaken', skipped: 'remSkipped', missed: 'remMissed' } as const)[g.status])
  const dayLabel = (g: LocalReminderGroup) => `${t(lang, 'remDay')} ${g.day_index + 1} · ${timePhrase(g.local_time_hhmm, lang)}`
  const names = (g: LocalReminderGroup) => g.medicines.map((m) => m.name).join(', ')
  // Start the list at the next dose, so an old schedule never hides what is due.
  const from = activeGroup ? groups.indexOf(activeGroup) : Math.max(0, groups.length - 4)


  const isDue = !!activeGroup && (live ? now >= dueAt(activeGroup) : answered === 0)
  const when = activeGroup ? timePhrase(activeGroup.local_time_hhmm, lang) : ''
  const step = summary.course_complete ? 'complete' : activeGroup ? `${activeGroup.group_key}:${activeGroup.status}:${isDue ? 'due' : 'next'}` : 'empty'
  const say = summary.course_complete
    ? [t(lang, 'remCourseComplete')]
    : !activeGroup
      ? [t(lang, 'remTitle')]
      : isDue
        ? [`${t(lang, 'remVNow')}: ${names(activeGroup)}.`, t(lang, 'remVAsk')]
        : [`${t(lang, 'remVNext')}: ${names(activeGroup)}, ${when}.`, t(lang, 'remVWill')]
  useVoiceStep(
    voice,
    step,
    say,
    (text) => {
      if (isReplayCommand(text)) {
        voice.convo?.replay()
        return true
      }
      const action = activeGroup ? interpretReminderAnswer(text) : null
      if (!action || !activeGroup) return false
      void respondGroup(activeGroup.group_key, action, 'voice')
      return true
    },
    isDue,
  )

  // The dose time arrived while the app is open: also show a notification if allowed
  const dueBody = live && isDue ? `${t(lang, 'remVNow')}: ${names(activeGroup)}` : null
  useEffect(() => {
    if (!dueBody || !('Notification' in window) || Notification.permission !== 'granted') return
    try {
      new Notification('SwasthyaVaani · స్వాస్థ్యవాణి', { body: dueBody })
    } catch {
      // some phones allow notifications only from the service worker; the spoken reminder still plays
    }
  }, [dueBody])

  return (
    <section className="screen" data-testid="reminders-screen">
      <div className="assistant">
        {voice.canSpeak && <ListenButton label={t(lang, 'listenNow')} speaking={voice.speaking} onClick={() => voice.convo?.replay()} />}
        <h2 className="screen-title">{t(lang, 'remTitle')}</h2>
      </div>

      {activeGroup && (
        <div className="card live-reminder-card" data-testid="live-reminder-card">
          <p className="small">{dayLabel(activeGroup)}</p>
          <h3 className="card-title">
            {live && !isDue ? `${t(lang, 'remVNext')}: ${names(activeGroup)}` : `${names(activeGroup)} — ${t(lang, 'remAsk')}`}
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
          {voice.canSpeak && (
            <button type="button" className="pill-btn" onClick={() => voice.convo?.say([t(lang, 'remCourseComplete')])} aria-label={t(lang, 'listenNow')}>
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
              <button type="button" className="pill-btn" onClick={() => setSosCounts((c) => ({ ...c, [m.id]: (c[m.id] ?? 0) + 1 }))} data-testid={`sos-log-${m.id}`}>
                {t(lang, 'remTaken')} ({sosCounts[m.id] ?? 0})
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
