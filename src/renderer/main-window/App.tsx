import { useState, useEffect, useRef } from 'react'
import type { TimerState, Settings, Stats, TimerMode } from '../../shared/types'
import { playSound, playTick } from '../sound'

// SVGサークルの半径と円周（r=90）
const RADIUS = 90
const CIRCUMFERENCE = 2 * Math.PI * RADIUS // ≈ 565.49

// MM:SS 形式にフォーマット
function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

// モードごとの総秒数
function getTotalSeconds(mode: TimerMode, settings: Settings): number {
  switch (mode) {
    case 'focus':
      return settings.focusDuration * 60
    case 'short-break':
      return settings.shortBreakDuration * 60
    case 'long-break':
      return settings.longBreakDuration * 60
  }
}

// フェーズラベル
function getPhaseLabel(mode: TimerMode): string {
  switch (mode) {
    case 'focus':
      return 'FOCUS'
    case 'short-break':
      return 'SHORT BREAK'
    case 'long-break':
      return 'LONG BREAK'
  }
}

// ISO 週キー（'YYYY-WW'）
function getWeekKey(date: Date): string {
  const tmp = new Date(date)
  tmp.setHours(0, 0, 0, 0)
  tmp.setDate(tmp.getDate() + 3 - ((tmp.getDay() + 6) % 7))
  const week1 = new Date(tmp.getFullYear(), 0, 4)
  const weekNum =
    1 +
    Math.round(((tmp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
  return `${tmp.getFullYear()}-${String(weekNum).padStart(2, '0')}`
}

// 今日の日付キー（'YYYY-MM-DD'）
function getDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// 今週のセッション合計（dailySessions から集計）
function getWeekSessions(stats: Stats): number {
  const thisWeek = getWeekKey(new Date())
  return Object.entries(stats.dailySessions).reduce((total, [key, count]) => {
    // 'YYYY-MM-DD' をローカル日付として解釈するためT00:00:00を付加
    return getWeekKey(new Date(key + 'T00:00:00')) === thisWeek ? total + count : total
  }, 0)
}

// 今日の合計作業時間を表示用文字列に変換（分 → 'm' or 'h' 表記）
function formatTodayTotal(sessions: number, focusDuration: number): string {
  const totalMinutes = sessions * focusDuration
  if (totalMinutes === 0) return '0m'
  if (totalMinutes < 60) return `${totalMinutes}m`
  const hours = totalMinutes / 60
  return `${Math.round(hours * 10) / 10}h`
}

const MODE_TABS: { key: TimerMode; label: string }[] = [
  { key: 'focus', label: '作業' },
  { key: 'short-break', label: '短い休憩' },
  { key: 'long-break', label: '長い休憩' },
]

function App(): JSX.Element {
  const [timerState, setTimerState] = useState<TimerState | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  // ティック音用: 直前の remaining を追跡
  const prevRemainingRef = useRef<number | null>(null)
  // 設定への最新参照（onSoundPlay コールバック内で使用）
  const settingsRef = useRef<Settings | null>(null)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    // 初期データを並列取得
    window.api.timerGetState().then(setTimerState)
    window.api.settingsGet().then(setSettings)
    window.api.statsGet().then(setStats)

    // IPC イベントリスナー登録
    const unsubTimer = window.api.onTimerStateUpdated(setTimerState)
    const unsubSettings = window.api.onSettingsUpdated(setSettings)
    const unsubStats = window.api.onStatsUpdated(setStats)

    // T26: セッション完了音の再生（メインプロセスから受け取る）
    const unsubSound = window.api.onSoundPlay((completedMode) => {
      const s = settingsRef.current
      if (!s?.sound.enabled) return
      const soundType = completedMode === 'focus' ? s.sound.workEndSound : s.sound.breakEndSound
      playSound(soundType, s.sound.volume)
    })

    return () => {
      unsubTimer()
      unsubSettings()
      unsubStats()
      unsubSound()
    }
  }, [])

  // T27: ティック音（タイマー running 中、毎秒 remaining が変化したとき）
  useEffect(() => {
    if (!timerState || !settings) return
    if (
      timerState.status === 'running' &&
      settings.sound.enabled &&
      settings.sound.tickEnabled &&
      prevRemainingRef.current !== null &&
      prevRemainingRef.current !== timerState.remaining
    ) {
      playTick(settings.sound.volume)
    }
    prevRemainingRef.current = timerState.remaining
  }, [timerState, settings])

  // 初期データ待機中
  if (!timerState || !settings) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface">
        <div className="font-mono text-sm text-muted">Loading...</div>
      </div>
    )
  }

  const { mode, status, remaining, session, totalSessions } = timerState
  const totalSeconds = getTotalSeconds(mode, settings)
  const progress = totalSeconds > 0 ? remaining / totalSeconds : 0
  const dashoffset = CIRCUMFERENCE * (1 - progress)
  const isRunning = status === 'running'
  const isFocus = mode === 'focus'
  // フェーズカラー：作業=accent、休憩=break
  const phaseColor = isFocus ? '#e05a2b' : '#2b7ae0'
  const glowColor = isFocus ? 'rgba(224,90,43,0.2)' : 'rgba(43,122,224,0.2)'

  const todaySessions = stats ? (stats.dailySessions[getDateKey(new Date())] ?? 0) : 0
  const weekSessions = stats ? getWeekSessions(stats) : 0
  const todayTotal = formatTodayTotal(todaySessions, settings.focusDuration)

  const handleStartPause = (): void => {
    if (status === 'idle') {
      window.api.timerStart()
    } else if (status === 'running') {
      window.api.timerPause()
    } else if (status === 'paused') {
      window.api.timerResume()
    }
  }

  const handleModeTab = (newMode: TimerMode): void => {
    if (newMode !== mode) {
      window.api.timerSetMode(newMode)
    }
  }

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-surface">
      {/* モードタブ（T11） */}
      <div className="px-6 pt-7 pb-4">
        <div className="flex gap-1 rounded-lg bg-bg p-1">
          {MODE_TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => handleModeTab(key)}
              className={[
                'flex-1 rounded-md py-1.5 text-[11px] tracking-[0.06em] transition-all',
                mode === key
                  ? 'bg-surface text-text-base shadow-sm'
                  : 'text-muted hover:text-text-base',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* メインコンテンツ（T12〜T15） */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        {/* SVGサークルプログレスバー（T12） */}
        <div className="relative" style={{ width: 200, height: 200 }}>
          <svg
            width="200"
            height="200"
            viewBox="0 0 200 200"
            style={{ transform: 'rotate(-90deg)' }}
          >
            {/* 背景リング */}
            <circle cx="100" cy="100" r={RADIUS} fill="none" stroke="#2a2a2a" strokeWidth="4" />
            {/* プログレスリング */}
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              stroke={phaseColor}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashoffset}
              style={{
                filter: `drop-shadow(0 0 6px ${phaseColor})`,
                transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease',
              }}
            />
          </svg>
          {/* タイマー中央表示（T13） */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
            <div className="font-mono text-[42px] font-light leading-none tracking-[-0.02em] text-text-base">
              {formatTime(remaining)}
            </div>
            <div className="text-[10px] tracking-[0.25em] uppercase" style={{ color: phaseColor }}>
              {getPhaseLabel(mode)}
            </div>
          </div>
        </div>

        {/* 操作ボタン（T14） */}
        <div className="flex items-center gap-4">
          {/* リセット */}
          <button
            onClick={() => window.api.timerReset()}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition-all hover:border-text-base hover:text-text-base"
            title="リセット"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          {/* 開始・一時停止・再開 */}
          <button
            onClick={handleStartPause}
            className="flex h-13 w-13 items-center justify-center rounded-full transition-all"
            style={{ background: phaseColor, boxShadow: `0 0 20px ${glowColor}` }}
            title={isRunning ? '一時停止' : status === 'paused' ? '再開' : '開始'}
          >
            {isRunning ? (
              // 一時停止アイコン
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              // 再生アイコン
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <polygon points="5,3 19,12 5,21" />
              </svg>
            )}
          </button>

          {/* スキップ */}
          <button
            onClick={() => window.api.timerSkip()}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition-all hover:border-text-base hover:text-text-base"
            title="スキップ"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="5,4 15,12 5,20" />
              <line x1="19" y1="5" x2="19" y2="19" />
            </svg>
          </button>
        </div>

        {/* セッションドット（T15） */}
        <div className="flex items-center gap-2">
          {Array.from({ length: totalSessions }, (_, i) => {
            const dotNum = i + 1 // 1始まり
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
      </div>

      {/* 統計セクション（T16） */}
      <div className="px-6 pb-6 pt-4">
        <div className="mb-4 border-t border-border" />
        <div className="flex overflow-hidden rounded-lg" style={{ gap: 1, background: '#2a2a2a' }}>
          <div className="flex flex-1 flex-col items-center bg-bg py-2.5">
            <div className="font-mono text-lg text-text-base">{todaySessions}</div>
            <div className="mt-0.5 text-[9px] uppercase tracking-[0.15em] text-muted">今日</div>
          </div>
          <div className="flex flex-1 flex-col items-center bg-bg py-2.5">
            <div className="font-mono text-lg text-text-base">{weekSessions}</div>
            <div className="mt-0.5 text-[9px] uppercase tracking-[0.15em] text-muted">今週</div>
          </div>
          <div className="flex flex-1 flex-col items-center bg-bg py-2.5">
            <div className="font-mono text-lg text-text-base">{todayTotal}</div>
            <div className="mt-0.5 text-[9px] uppercase tracking-[0.15em] text-muted">今日の計</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
