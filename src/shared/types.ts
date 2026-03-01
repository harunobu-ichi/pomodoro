// プロセス間で共有するTypeScript型定義

export type TimerMode = 'focus' | 'short-break' | 'long-break'
export type TimerStatus = 'idle' | 'running' | 'paused'

export interface TimerState {
  mode: TimerMode
  status: TimerStatus
  remaining: number // 残り秒数
  session: number // 現在のセッション番号（1始まり）
  totalSessions: number // 長い休憩までのセッション数
}

export interface SoundSettings {
  enabled: boolean
  workEndSound: 'beep-high' | 'beep-low' | 'double-beep'
  breakEndSound: 'beep-high' | 'beep-low' | 'double-beep'
  volume: number // 0〜100
  tickEnabled: boolean
}

export interface NotificationSettings {
  enabled: boolean
}

export interface Settings {
  focusDuration: number // 分（デフォルト: 25）
  shortBreakDuration: number // 分（デフォルト: 5）
  longBreakDuration: number // 分（デフォルト: 15）
  sessionsUntilLongBreak: number // デフォルト: 4
  autoStart: boolean // デフォルト: false
  sound: SoundSettings
  notification: NotificationSettings
}

export interface Stats {
  dailySessions: Record<string, number> // 'YYYY-MM-DD' → 完了セッション数
  weeklyMinutes: Record<string, number> // 'YYYY-WW' → 累計作業分数
}
