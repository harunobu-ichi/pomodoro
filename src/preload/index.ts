import { contextBridge } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// カスタムAPIをレンダラーに公開
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', {})
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore: contextIsolation無効時のフォールバック
  window.electron = electronAPI
  // @ts-ignore: contextIsolation無効時のフォールバック
  window.api = {}
}
