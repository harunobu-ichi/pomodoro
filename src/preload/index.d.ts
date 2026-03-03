// preload APIの型定義

import { ElectronAPI } from '@electron-toolkit/preload'
import type { TimerState, Settings, Stats, TimerMode } from '../shared/types'

interface Api {
  // タイマー操作
  timerStart: () => Promise<TimerState>
  timerPause: () => Promise<TimerState>
  timerResume: () => Promise<TimerState>
  timerReset: () => Promise<TimerState>
  timerSkip: () => Promise<TimerState>
  timerGetState: () => Promise<TimerState>
  timerSetMode: (mode: TimerMode) => Promise<TimerState>

  // 統計
  statsGet: () => Promise<Stats>

  // 設定
  settingsGet: () => Promise<Settings>
  settingsSave: (settings: Settings) => Promise<Settings>

  // ウィンドウ操作
  openSettings: () => Promise<void>
  openMain: () => Promise<void>

  // アプリ終了
  appQuit: () => Promise<void>

  // イベントリスナー
  onTimerStateUpdated: (callback: (state: TimerState) => void) => () => void
  onSettingsUpdated: (callback: (settings: Settings) => void) => () => void
  onStatsUpdated: (callback: (stats: Stats) => void) => () => void
  // T26: サウンド再生指示（メイン → レンダラー）
  onSoundPlay: (callback: (mode: string) => void) => () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
