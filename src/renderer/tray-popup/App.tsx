import { useState, useEffect, useRef } from 'react'
import type { TimerState, Settings, TimerMode } from '../../shared/types'
import { formatTime, getTotalSeconds } from '../../shared/utils'
import { playSound } from '../sound'

// フェーズラベル（セッション情報付き）
function getPhaseLabel(mode: TimerMode, session: number, totalSessions: number): string {
  switch (mode) {
    case 'focus':
      return `Focus — セッション ${session}/${totalSessions}`
    case 'short-break':
      return 'Short Break'
    case 'long-break':
      return 'Long Break'
  }
}

function App(): JSX.Element {
  const [timerState, setTimerState] = useState<TimerState | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  // サウンド再生コールバック内で最新の設定を参照するための ref
  const settingsRef = useRef<Settings | null>(null)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    window.api.timerGetState().then(setTimerState)
    window.api.settingsGet().then(setSettings)

    const unsubTimer = window.api.onTimerStateUpdated(setTimerState)
    const unsubSettings = window.api.onSettingsUpdated(setSettings)

    // セッション完了音の再生（trayPopup は常駐しているためここで一元管理）
    const unsubSound = window.api.onSoundPlay((completedMode) => {
      const s = settingsRef.current
      if (!s?.sound.enabled) return
      const soundType = completedMode === 'focus' ? s.sound.workEndSound : s.sound.breakEndSound
      playSound(soundType, s.sound.volume)
    })

    return () => {
      unsubTimer()
      unsubSettings()
      unsubSound()
    }
  }, [])

  if (!timerState || !settings) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg">
        <div className="font-mono text-xs text-muted">Loading...</div>
      </div>
    )
  }

  const { mode, status, remaining, session, totalSessions } = timerState
  const totalSeconds = getTotalSeconds(mode, settings)
  const progress = totalSeconds > 0 ? remaining / totalSeconds : 0

  const isFocus = mode === 'focus'
  const isRunning = status === 'running'
  const phaseColor = isFocus ? '#e05a2b' : '#2b7ae0'

  const handleStartPause = (): void => {
    if (status === 'idle') {
      window.api.timerStart()
    } else if (status === 'running') {
      window.api.timerPause()
    } else if (status === 'paused') {
      window.api.timerResume()
    }
  }

  return (
    <div className="flex h-screen select-none flex-col bg-bg p-4" style={{ gap: 14 }}>
      {/* 時刻・フェーズ */}
      <div className="text-center">
        <div className="font-mono text-[36px] font-light leading-none tracking-[-0.02em] text-text-base">
          {formatTime(remaining)}
        </div>
        <div
          className="mt-1.5 text-[10px] tracking-[0.25em] uppercase"
          style={{ color: phaseColor }}
        >
          {getPhaseLabel(mode, session, totalSessions)}
        </div>
      </div>

      {/* プログレスバー */}
      <div className="h-0.75 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${progress * 100}%`,
            background: phaseColor,
            boxShadow: `0 0 8px ${phaseColor}`,
          }}
        />
      </div>

      {/* 操作ボタン */}
      <div className="flex gap-2">
        {/* リセット */}
        <button
          onClick={() => window.api.timerReset()}
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border py-2 font-mono text-[11px] tracking-[0.06em] text-muted transition-all hover:border-text-base hover:text-text-base"
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          リセット
        </button>

        {/* 開始・一時停止・再開 */}
        <button
          onClick={handleStartPause}
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md py-2 font-mono text-[11px] tracking-[0.06em] text-white transition-all"
          style={{ background: phaseColor }}
        >
          {isRunning ? (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="white">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
              一時停止
            </>
          ) : (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="white">
                <polygon points="5,3 19,12 5,21" />
              </svg>
              {status === 'paused' ? '再開' : '開始'}
            </>
          )}
        </button>

        {/* スキップ */}
        <button
          onClick={() => window.api.timerSkip()}
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border py-2 font-mono text-[11px] tracking-[0.06em] text-muted transition-all hover:border-text-base hover:text-text-base"
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="5,4 15,12 5,20" />
            <line x1="19" y1="5" x2="19" y2="19" />
          </svg>
          スキップ
        </button>
      </div>

      {/* セッションドット */}
      <div className="flex items-center justify-center gap-2">
        {Array.from({ length: totalSessions }, (_, i) => {
          const dotNum = i + 1
          const isDone = dotNum < session
          const isCurrent = dotNum === session
          return (
            <div
              key={i}
              className="h-2 w-2 rounded-full transition-all"
              style={
                isDone
                  ? { background: phaseColor }
                  : isCurrent
                    ? {
                        background: 'transparent',
                        border: `1.5px solid ${phaseColor}`,
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        ['--dot-pulse-color' as any]: `${phaseColor}33`,
                        animation: 'dot-pulse 1.5s ease-in-out infinite',
                      }
                    : { background: '#2a2a2a' }
              }
            />
          )
        })}
      </div>

      {/* 区切り線 */}
      <div className="border-t border-border" />

      {/* フッター */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.api.openSettings()}
            className="flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-muted transition-all hover:text-text-base"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14" />
              <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
            </svg>
            設定
          </button>
          <button
            onClick={() => window.api.openMain()}
            className="flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-muted transition-all hover:text-text-base"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
            メインを開く
          </button>
        </div>
        <button
          onClick={() => window.api.appQuit()}
          className="cursor-pointer font-mono text-[11px] text-muted transition-all hover:text-text-base"
        >
          終了
        </button>
      </div>
    </div>
  )
}

export default App
