// メインプロセスエントリ: ウィンドウ管理・IPCハンドラー登録

import { app, BrowserWindow, ipcMain, shell, Notification } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { PomodoroTimer } from './timer'
import { getSettings, saveSettings, validateSettings, getStats } from './store'
import { initTray, updateTrayTitle } from './tray'
import type { TimerState, TimerMode } from '../shared/types'

let mainWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null

// タイマー状態を全ウィンドウへブロードキャスト
function broadcastStats(): void {
  const stats = getStats()
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    if (!win.isDestroyed()) {
      win.webContents.send('stats:updated', stats)
    }
  }
}

function broadcastTimerState(state: TimerState): void {
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    if (!win.isDestroyed()) {
      win.webContents.send('timer:state-updated', state)
    }
  }
  // T17: メニューバータイトルを更新
  updateTrayTitle(state)
}

const timer = new PomodoroTimer(
  (state) => broadcastTimerState(state),
  (completedMode) => {
    // 統計をブロードキャスト（セッション完了時）
    broadcastStats()

    // T28: macOS デスクトップ通知
    const settings = getSettings()
    if (settings.notification.enabled && Notification.isSupported()) {
      const notif = new Notification({
        title: completedMode === 'focus' ? 'お疲れ様です！' : '休憩終了！',
        body:
          completedMode === 'focus'
            ? '集中セッションが完了しました。休憩を取りましょう。'
            : '次の作業セッションを始めましょう。',
      })
      notif.show()
    }

    // T26: サウンド再生をレンダラーへ指示
    const windows = BrowserWindow.getAllWindows()
    for (const win of windows) {
      if (!win.isDestroyed()) {
        win.webContents.send('sound:play', completedMode)
      }
    }
  }
)

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 320,
    height: 520,
    show: false,
    resizable: false,
    minimizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    // https/http のみ外部ブラウザで開く（file://, ftp:// 等は拒否）
    if (details.url.startsWith('https://') || details.url.startsWith('http://')) {
      shell.openExternal(details.url)
    }
    return { action: 'deny' }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/main-window/index.html`)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/main_window.html'))
  }
}

function createSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 400,
    height: 480,
    show: false,
    resizable: false,
    minimizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  settingsWindow.on('ready-to-show', () => {
    settingsWindow?.show()
  })

  settingsWindow.on('closed', () => {
    settingsWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    settingsWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/settings/index.html`)
  } else {
    settingsWindow.loadFile(join(__dirname, '../renderer/settings.html'))
  }
}

function registerIpcHandlers(): void {
  // タイマー操作（レンダラー → メイン）
  ipcMain.handle('timer:start', () => {
    timer.start()
    return timer.getState()
  })

  ipcMain.handle('timer:pause', () => {
    timer.pause()
    return timer.getState()
  })

  ipcMain.handle('timer:resume', () => {
    timer.resume()
    return timer.getState()
  })

  ipcMain.handle('timer:reset', () => {
    timer.reset()
    return timer.getState()
  })

  ipcMain.handle('timer:skip', () => {
    timer.skip()
    return timer.getState()
  })

  // タイマー状態の取得
  ipcMain.handle('timer:get-state', () => {
    return timer.getState()
  })

  // モード手動切り替え
  ipcMain.handle('timer:set-mode', (_event, mode: unknown) => {
    const VALID_MODES: TimerMode[] = ['focus', 'short-break', 'long-break']
    if (!VALID_MODES.includes(mode as TimerMode)) {
      throw new Error(`不正なモード: ${mode}`)
    }
    timer.setMode(mode as TimerMode)
    return timer.getState()
  })

  // 統計取得
  ipcMain.handle('stats:get', () => {
    return getStats()
  })

  // 設定操作
  ipcMain.handle('settings:get', () => {
    return getSettings()
  })

  ipcMain.handle('settings:save', (_event, settings) => {
    const validated = validateSettings(settings)
    if (!validated) {
      throw new Error('Invalid settings: バリデーション失敗')
    }
    saveSettings(validated)
    timer.applySettings()
    // 設定変更を全ウィンドウへ通知
    const windows = BrowserWindow.getAllWindows()
    for (const win of windows) {
      if (!win.isDestroyed()) {
        win.webContents.send('settings:updated', getSettings())
      }
    }
    return getSettings()
  })

  // ウィンドウ操作
  ipcMain.handle('window:open-settings', () => {
    createSettingsWindow()
  })

  ipcMain.handle('window:open-main', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show()
      mainWindow.focus()
    } else {
      createMainWindow()
    }
  })

  // アプリ終了
  ipcMain.handle('app:quit', () => {
    app.quit()
  })
}

app.whenReady().then(() => {
  registerIpcHandlers()
  // T17/T18: Tray 初期化（Dock 非表示も内包）
  initTray()
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
