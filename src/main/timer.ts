// setIntervalベースのタイマーロジック
// タイマー状態はメインプロセスで一元管理し、変更時にコールバックで通知する

import type { TimerMode, TimerState } from '../shared/types'
import { getSettings, recordCompletedSession } from './store'

type OnStateChanged = (state: TimerState) => void
type OnSessionCompleted = (mode: TimerMode) => void

export class PomodoroTimer {
  private state: TimerState
  private intervalId: ReturnType<typeof setInterval> | null = null
  private onStateChanged: OnStateChanged
  private onSessionCompleted: OnSessionCompleted

  constructor(onStateChanged: OnStateChanged, onSessionCompleted: OnSessionCompleted) {
    this.onStateChanged = onStateChanged
    this.onSessionCompleted = onSessionCompleted

    const settings = getSettings()
    this.state = {
      mode: 'focus',
      status: 'idle',
      remaining: settings.focusDuration * 60,
      session: 1,
      totalSessions: settings.sessionsUntilLongBreak,
    }
  }

  getState(): TimerState {
    return { ...this.state }
  }

  start(): void {
    if (this.state.status !== 'idle') return
    this.state.status = 'running'
    this.startInterval()
    this.emit()
  }

  pause(): void {
    if (this.state.status !== 'running') return
    this.state.status = 'paused'
    this.clearInterval()
    this.emit()
  }

  resume(): void {
    if (this.state.status !== 'paused') return
    this.state.status = 'running'
    this.startInterval()
    this.emit()
  }

  reset(): void {
    this.clearInterval()
    const settings = getSettings()
    this.state = {
      mode: 'focus',
      status: 'idle',
      remaining: settings.focusDuration * 60,
      session: 1,
      totalSessions: settings.sessionsUntilLongBreak,
    }
    this.emit()
  }

  skip(): void {
    this.clearInterval()
    this.advance()
    this.emit()

    const settings = getSettings()
    if (settings.autoStart) {
      this.state.status = 'running'
      this.startInterval()
      this.emit()
    }
  }

  // モードを手動切り替え（現在のタイマーをリセットして指定モードのidleに移行）
  setMode(mode: TimerMode): void {
    this.clearInterval()
    const settings = getSettings()
    this.state = {
      ...this.state,
      mode,
      status: 'idle',
      remaining: this.getDurationForMode(mode) * 60,
      totalSessions: settings.sessionsUntilLongBreak,
    }
    this.emit()
  }

  // 設定変更後に現在のモードの残り時間を再計算する（idle時のみ適用）
  applySettings(): void {
    const settings = getSettings()
    this.state.totalSessions = settings.sessionsUntilLongBreak
    if (this.state.status === 'idle') {
      this.state.remaining = this.getDurationForMode(this.state.mode) * 60
      this.emit()
    }
  }

  private startInterval(): void {
    this.intervalId = setInterval(() => this.tick(), 1000)
  }

  private clearInterval(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
  }

  private tick(): void {
    if (this.state.remaining > 0) {
      this.state.remaining -= 1
      this.emit()
    } else {
      // タイムアップ：セッション完了処理
      this.clearInterval()
      this.handleSessionComplete()
    }
  }

  private handleSessionComplete(): void {
    const completedMode = this.state.mode

    // 作業セッション完了時のみ統計を記録
    if (completedMode === 'focus') {
      const settings = getSettings()
      recordCompletedSession(settings.focusDuration)
    }

    this.onSessionCompleted(completedMode)
    this.advance()

    const settings = getSettings()
    if (settings.autoStart) {
      this.state.status = 'running'
      this.startInterval()
    }

    this.emit()
  }

  // 次のモード・セッション番号に遷移する
  private advance(): void {
    const settings = getSettings()

    if (this.state.mode === 'focus') {
      // 作業 → 休憩（セッション数に応じて長い/短い休憩を選択）
      if (this.state.session >= settings.sessionsUntilLongBreak) {
        this.state.mode = 'long-break'
      } else {
        this.state.mode = 'short-break'
      }
    } else {
      // 休憩 → 作業（長い休憩後はセッション番号をリセット）
      if (this.state.mode === 'long-break') {
        this.state.session = 1
      } else {
        this.state.session += 1
      }
      this.state.mode = 'focus'
    }

    this.state.status = 'idle'
    this.state.remaining = this.getDurationForMode(this.state.mode) * 60
    this.state.totalSessions = settings.sessionsUntilLongBreak
  }

  private getDurationForMode(mode: TimerMode): number {
    const settings = getSettings()
    switch (mode) {
      case 'focus':
        return settings.focusDuration
      case 'short-break':
        return settings.shortBreakDuration
      case 'long-break':
        return settings.longBreakDuration
    }
  }

  private emit(): void {
    this.onStateChanged({ ...this.state })
  }
}
