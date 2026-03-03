// electron-storeによる設定・統計の永続化

import Store from 'electron-store'
import type { Settings, Stats } from '../shared/types'
import { formatDateKey, formatWeekKey } from '../shared/utils'

interface StoreSchema {
  settings: Settings
  stats: Stats
}

const DEFAULT_SETTINGS: Settings = {
  focusDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  sessionsUntilLongBreak: 4,
  autoStart: false,
  sound: {
    enabled: true,
    workEndSound: 'double-beep',
    breakEndSound: 'beep-low',
    volume: 70,
    tickEnabled: false,
  },
  notification: {
    enabled: true,
  },
}

const DEFAULT_STATS: Stats = {
  dailySessions: {},
  weeklyMinutes: {},
}

export const store = new Store<StoreSchema>({
  defaults: {
    settings: DEFAULT_SETTINGS,
    stats: DEFAULT_STATS,
  },
})

export function getSettings(): Settings {
  return store.get('settings')
}

// IPCで受け取った unknown 値を検証し、安全な Settings オブジェクトを返す
// バリデーション失敗時は null を返す
export function validateSettings(input: unknown): Settings | null {
  if (typeof input !== 'object' || input === null) return null
  const s = input as Record<string, unknown>

  const focusDuration = Number(s['focusDuration'])
  const shortBreakDuration = Number(s['shortBreakDuration'])
  const longBreakDuration = Number(s['longBreakDuration'])
  const sessionsUntilLongBreak = Number(s['sessionsUntilLongBreak'])

  if (
    !Number.isInteger(focusDuration) ||
    focusDuration < 1 ||
    focusDuration > 60 ||
    !Number.isInteger(shortBreakDuration) ||
    shortBreakDuration < 1 ||
    shortBreakDuration > 30 ||
    !Number.isInteger(longBreakDuration) ||
    longBreakDuration < 1 ||
    longBreakDuration > 60 ||
    !Number.isInteger(sessionsUntilLongBreak) ||
    sessionsUntilLongBreak < 1 ||
    sessionsUntilLongBreak > 10
  )
    return null

  if (typeof s['autoStart'] !== 'boolean') return null

  const sound = s['sound']
  if (typeof sound !== 'object' || sound === null) return null
  const snd = sound as Record<string, unknown>
  const VALID_SOUNDS = ['beep-high', 'beep-low', 'double-beep']
  if (
    typeof snd['enabled'] !== 'boolean' ||
    !VALID_SOUNDS.includes(String(snd['workEndSound'])) ||
    !VALID_SOUNDS.includes(String(snd['breakEndSound'])) ||
    typeof snd['volume'] !== 'number' ||
    snd['volume'] < 0 ||
    snd['volume'] > 100 ||
    typeof snd['tickEnabled'] !== 'boolean'
  )
    return null

  const notification = s['notification']
  if (typeof notification !== 'object' || notification === null) return null
  const notif = notification as Record<string, unknown>
  if (typeof notif['enabled'] !== 'boolean') return null

  return {
    focusDuration,
    shortBreakDuration,
    longBreakDuration,
    sessionsUntilLongBreak,
    autoStart: s['autoStart'] as boolean,
    sound: {
      enabled: snd['enabled'] as boolean,
      workEndSound: snd['workEndSound'] as 'beep-high' | 'beep-low' | 'double-beep',
      breakEndSound: snd['breakEndSound'] as 'beep-high' | 'beep-low' | 'double-beep',
      volume: snd['volume'] as number,
      tickEnabled: snd['tickEnabled'] as boolean,
    },
    notification: {
      enabled: notif['enabled'] as boolean,
    },
  }
}

export function saveSettings(settings: Settings): void {
  store.set('settings', settings)
}

export function getStats(): Stats {
  return store.get('stats')
}

// 作業セッション完了時に統計を更新する
export function recordCompletedSession(durationMinutes: number): void {
  const now = new Date()
  const dateKey = formatDateKey(now) // 'YYYY-MM-DD'
  const weekKey = formatWeekKey(now) // 'YYYY-WW'

  const stats = getStats()

  stats.dailySessions[dateKey] = (stats.dailySessions[dateKey] ?? 0) + 1
  stats.weeklyMinutes[weekKey] = (stats.weeklyMinutes[weekKey] ?? 0) + durationMinutes

  store.set('stats', stats)
}
