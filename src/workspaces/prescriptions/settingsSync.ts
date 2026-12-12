import type { Lang } from '../../domain/types'
import {
  DEFAULT_CLIENT_SETTINGS,
  type ClientSettings,
  saveClientSettings,
} from '../../prescription/schedulerClient'

interface BackendSettings {
  lang: Lang
  voice_speed: number
  text_size: 'normal' | 'large' | 'xlarge'
  high_contrast: boolean
  reduced_motion: boolean
  meal_times: ClientSettings['meal_times']
  reader_mode: ClientSettings['reader_mode']
  missed_window_minutes: number
  refill_lead_days: number
}

export function clientSettingsToPayload(s: ClientSettings, lang: Lang): BackendSettings {
  return {
    lang,
    voice_speed: s.voice_speed,
    text_size: s.text_size,
    high_contrast: s.high_contrast,
    reduced_motion: s.reduced_motion,
    meal_times: s.meal_times,
    reader_mode: s.reader_mode,
    missed_window_minutes: s.missed_window_minutes,
    refill_lead_days: s.refill_lead_days,
  }
}

export function mergeBackendSettings(body: BackendSettings): ClientSettings {
  return {
    ...DEFAULT_CLIENT_SETTINGS,
    voice_speed: body.voice_speed,
    text_size: body.text_size,
    high_contrast: body.high_contrast,
    reduced_motion: body.reduced_motion,
    meal_times: body.meal_times,
    reader_mode: body.reader_mode,
    missed_window_minutes: body.missed_window_minutes,
    refill_lead_days: body.refill_lead_days,
  }
}

export async function pullSettingsFromBackend(): Promise<ClientSettings | null> {
  try {
    const res = await fetch('/api/settings')
    if (!res.ok) return null
    const body = (await res.json()) as BackendSettings
    const merged = mergeBackendSettings(body)
    saveClientSettings(merged)
    return merged
  } catch {
    return null
  }
}

export async function pushSettingsToBackend(s: ClientSettings, lang: Lang): Promise<void> {
  saveClientSettings(s)
  try {
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(clientSettingsToPayload(s, lang)),
    })
  } catch {
    // offline-first: local copy already saved
  }
}