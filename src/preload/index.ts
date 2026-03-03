// preload: レンダラーにIPC APIを公開する

import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  // タイマー操作
  timerStart: () => ipcRenderer.invoke('timer:start'),
  timerPause: () => ipcRenderer.invoke('timer:pause'),
  timerResume: () => ipcRenderer.invoke('timer:resume'),
  timerReset: () => ipcRenderer.invoke('timer:reset'),
  timerSkip: () => ipcRenderer.invoke('timer:skip'),
  timerGetState: () => ipcRenderer.invoke('timer:get-state'),
  timerSetMode: (mode: string) => ipcRenderer.invoke('timer:set-mode', mode),

  // 統計
  statsGet: () => ipcRenderer.invoke('stats:get'),

  // 設定
  settingsGet: () => ipcRenderer.invoke('settings:get'),
  settingsSave: (settings: unknown) => ipcRenderer.invoke('settings:save', settings),

  // ウィンドウ操作
  openSettings: () => ipcRenderer.invoke('window:open-settings'),
  openMain: () => ipcRenderer.invoke('window:open-main'),

  // アプリ終了
  appQuit: () => ipcRenderer.invoke('app:quit'),

  // イベントリスナー（メイン → レンダラー）
  onTimerStateUpdated: (callback: (state: unknown) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: unknown): void => callback(state)
    ipcRenderer.on('timer:state-updated', handler)
    // クリーンアップ関数を返す
    return () => ipcRenderer.removeListener('timer:state-updated', handler)
  },
  onSettingsUpdated: (callback: (settings: unknown) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, settings: unknown): void =>
      callback(settings)
    ipcRenderer.on('settings:updated', handler)
    return () => ipcRenderer.removeListener('settings:updated', handler)
  },
  onStatsUpdated: (callback: (stats: unknown) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, stats: unknown): void => callback(stats)
    ipcRenderer.on('stats:updated', handler)
    return () => ipcRenderer.removeListener('stats:updated', handler)
  },
  // T26: サウンド再生指示（メイン → レンダラー）
  onSoundPlay: (callback: (mode: string) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, mode: string): void => callback(mode)
    ipcRenderer.on('sound:play', handler)
    return () => ipcRenderer.removeListener('sound:play', handler)
  },
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore: contextIsolation無効時のフォールバック
  window.electron = electronAPI
  // @ts-ignore: contextIsolation無効時のフォールバック
  window.api = api
}
