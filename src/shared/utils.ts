// プロセス間で共有するユーティリティ関数

import type { TimerMode, Settings } from './types'

// 秒数を MM:SS 形式にフォーマット
export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

// モードごとの総秒数
export function getTotalSeconds(mode: TimerMode, settings: Settings): number {
  switch (mode) {
    case 'focus':
      return settings.focusDuration * 60
    case 'short-break':
      return settings.shortBreakDuration * 60
    case 'long-break':
      return settings.longBreakDuration * 60
  }
}

// Date を 'YYYY-MM-DD' 形式のキーに変換
export function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Date を ISO 週番号 'YYYY-WW' 形式のキーに変換（月曜始まり）
export function formatWeekKey(date: Date): string {
  const tmp = new Date(date)
  tmp.setHours(0, 0, 0, 0)
  tmp.setDate(tmp.getDate() + 3 - ((tmp.getDay() + 6) % 7))
  const week1 = new Date(tmp.getFullYear(), 0, 4)
  const weekNum =
    1 +
    Math.round(((tmp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
  return `${tmp.getFullYear()}-${String(weekNum).padStart(2, '0')}`
}
