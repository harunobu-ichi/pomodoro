// メニューバーアイコン・ドロップダウンパネル管理

import { app, BrowserWindow, Tray, nativeImage } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import type { TimerState } from '../shared/types'

let tray: Tray | null = null
let trayPopup: BrowserWindow | null = null

// 秒数を MM:SS 形式にフォーマット
function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

// T18: Dock 非表示
function hideDock(): void {
  if (process.platform === 'darwin') {
    app.dock.hide()
  }
}

// T19: ドロップダウンパネル（BrowserWindow）を作成
function createTrayPopup(): BrowserWindow {
  const popup = new BrowserWindow({
    width: 280,
    height: 330,
    show: false,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    popup.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/tray-popup/index.html`)
  } else {
    popup.loadFile(join(__dirname, '../renderer/tray_popup.html'))
  }

  // フォーカスを失ったら非表示
  popup.on('blur', () => {
    popup.hide()
  })

  return popup
}

// T17: Tray を初期化する
export function initTray(): void {
  hideDock()

  // iconTemplate.png を Template Image として読み込む
  const iconPath = join(__dirname, '../../resources/iconTemplate.png')
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 })
  icon.setTemplateImage(true)

  tray = new Tray(icon)
  tray.setTitle('🍅')
  tray.setToolTip('Pomodoro')

  trayPopup = createTrayPopup()

  // Tray クリック: ドロップダウン表示・位置制御
  tray.on('click', (_event, bounds) => {
    if (!trayPopup) return

    if (trayPopup.isVisible()) {
      trayPopup.hide()
      return
    }

    // アイコン中央直下に配置
    const popupBounds = trayPopup.getBounds()
    const x = Math.round(bounds.x + bounds.width / 2 - popupBounds.width / 2)
    const y = Math.round(bounds.y + bounds.height + 2)

    trayPopup.setPosition(x, y)
    trayPopup.show()
    trayPopup.focus()
  })
}

// T17: タイマー状態に応じてメニューバータイトルを更新
export function updateTrayTitle(state: TimerState): void {
  if (!tray) return

  const time = formatTime(state.remaining)

  // 動作中はインジケーター（●）を追加
  const indicator = state.status === 'running' ? ' ●' : ''
  tray.setTitle(`🍅 ${time}${indicator}`)
}

// trayPopup への参照を返す（index.ts でブロードキャスト用に使用）
export function getTrayPopup(): BrowserWindow | null {
  return trayPopup
}
