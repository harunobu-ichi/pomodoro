// プロセス間で共有するTypeScript型定義
// TODO: Phase 1以降で実装

export type TimerStatus = 'idle' | 'running' | 'paused'
export type SessionType = 'work' | 'short-break' | 'long-break'

export interface TimerState {
  status: TimerStatus
  sessionType: SessionType
  remaining: number // 残り秒数
  sessionCount: number
}

export interface Settings {
  workDuration: number // 分
  shortBreakDuration: number // 分
  longBreakDuration: number // 分
  sessionsUntilLongBreak: number
  autoStartSessions: boolean
  soundEnabled: boolean
  volume: number
  tickSoundEnabled: boolean
  notificationsEnabled: boolean
}
