import { useState, useEffect } from 'react'
import type { Settings, SoundSettings } from '../../shared/types'
import { playSound } from '../sound'

// ── タブ定義（T21）
type Tab = 'timer' | 'sound' | 'notification'

const TABS: { key: Tab; label: string }[] = [
  { key: 'timer', label: 'タイマー' },
  { key: 'sound', label: 'サウンド' },
  { key: 'notification', label: '通知' },
]

// ── 共通コンポーネント

// Stepper: −/＋ で数値を増減するコンポーネント（T22 + T33 キーボード入力対応）
interface StepperProps {
  value: number
  min: number
  max: number
  step?: number
  unit: string
  onChange: (value: number) => void
}

function Stepper({ value, min, max, step = 1, unit, onChange }: StepperProps): JSX.Element {
  // T33: キーボード入力用の一時的な文字列状態
  const [inputValue, setInputValue] = useState(String(value))

  // ボタン操作などで外部から value が変わった場合に同期（T33）
  useEffect(() => {
    setInputValue(String(value))
  }, [value])

  // ブラー時に min/max でクランプして確定（T33）
  const handleBlur = (): void => {
    const parsed = parseInt(inputValue, 10)
    if (isNaN(parsed)) {
      // 無効値 → 直前の有効値に戻す
      setInputValue(String(value))
    } else {
      const clamped = Math.min(max, Math.max(min, parsed))
      onChange(clamped)
      setInputValue(String(clamped))
    }
  }

  // Enter キーでブラーと同等の確定処理（T33）
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    } else if (e.key === 'Escape') {
      setInputValue(String(value))
      e.currentTarget.blur()
    }
  }

  return (
    <div className="flex items-center overflow-hidden rounded-[7px] border border-border">
      <button
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        className="flex h-[30px] w-[30px] items-center justify-center bg-surface2 font-mono text-base text-muted transition-all hover:bg-border hover:text-text-base disabled:opacity-40"
      >
        −
      </button>
      {/* T33: div → input type="number" に変更してキーボード入力を受け付ける */}
      <input
        type="number"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="w-[38px] border-x border-border bg-bg py-1.5 text-center font-mono text-[13px] text-text-base outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <div className="flex h-[30px] items-center bg-bg px-2 text-[10px] text-muted">{unit}</div>
      <button
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        className="flex h-[30px] w-[30px] items-center justify-center bg-surface2 font-mono text-base text-muted transition-all hover:bg-border hover:text-text-base disabled:opacity-40"
      >
        ＋
      </button>
    </div>
  )
}

// Toggle: ON/OFF スイッチ
function Toggle({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (value: boolean) => void
}): JSX.Element {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 flex-shrink-0 cursor-pointer rounded-[10px] transition-colors ${
        checked ? 'bg-accent' : 'bg-border'
      }`}
    >
      <span
        className="absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-all"
        style={{ left: checked ? '19px' : '3px' }}
      />
    </button>
  )
}

// GroupLabel: セクション見出し
function GroupLabel({ children }: { children: React.ReactNode }): JSX.Element {
  return <p className="text-[9px] uppercase tracking-[0.2em] text-muted">{children}</p>
}

// SettingRow: ラベル + コントロールの行
function SettingRow({
  label,
  sublabel,
  children,
}: {
  label: string
  sublabel?: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-[12px] text-text-base">{label}</span>
        {sublabel && <span className="text-[10px] text-muted">{sublabel}</span>}
      </div>
      {children}
    </div>
  )
}

// ── タイマータブ（T22）
function TimerTab({
  draft,
  onChange,
}: {
  draft: Settings
  onChange: (updated: Settings) => void
}): JSX.Element {
  const update = (partial: Partial<Settings>): void => onChange({ ...draft, ...partial })

  return (
    <div className="flex flex-col gap-5 p-6">
      <GroupLabel>時間設定</GroupLabel>

      <SettingRow label="作業時間" sublabel="集中する時間">
        <Stepper
          value={draft.focusDuration}
          min={1}
          max={60}
          unit="分"
          onChange={(v) => update({ focusDuration: v })}
        />
      </SettingRow>

      <SettingRow label="短い休憩" sublabel="セッション間の休憩">
        <Stepper
          value={draft.shortBreakDuration}
          min={1}
          max={30}
          unit="分"
          onChange={(v) => update({ shortBreakDuration: v })}
        />
      </SettingRow>

      <SettingRow label="長い休憩" sublabel="まとめ休憩">
        <Stepper
          value={draft.longBreakDuration}
          min={1}
          max={60}
          unit="分"
          onChange={(v) => update({ longBreakDuration: v })}
        />
      </SettingRow>

      <hr className="border-border" />
      <GroupLabel>セッション設定</GroupLabel>

      <SettingRow label="長い休憩までの回数" sublabel="作業セッション何回ごとに長い休憩を入れるか">
        <Stepper
          value={draft.sessionsUntilLongBreak}
          min={2}
          max={8}
          unit="回"
          onChange={(v) => update({ sessionsUntilLongBreak: v })}
        />
      </SettingRow>

      <SettingRow label="自動開始" sublabel="セッション終了後に自動で次を開始">
        <Toggle checked={draft.autoStart} onChange={(v) => update({ autoStart: v })} />
      </SettingRow>
    </div>
  )
}

// ── サウンドタブ（T23）※プレビュー機能は T26 完了後に有効化
const SOUND_OPTIONS: { value: SoundSettings['workEndSound']; label: string }[] = [
  { value: 'beep-high', label: 'ビープ (高)' },
  { value: 'beep-low', label: 'ビープ (低)' },
  { value: 'double-beep', label: 'ダブルビープ' },
]

function SoundTab({
  draft,
  onChange,
}: {
  draft: Settings
  onChange: (updated: Settings) => void
}): JSX.Element {
  const updateSound = (partial: Partial<Settings['sound']>): void =>
    onChange({ ...draft, sound: { ...draft.sound, ...partial } })

  const { sound } = draft

  return (
    <div className="flex flex-col gap-5 p-6">
      <GroupLabel>サウンド設定</GroupLabel>

      <SettingRow label="サウンドを有効にする">
        <Toggle checked={sound.enabled} onChange={(v) => updateSound({ enabled: v })} />
      </SettingRow>

      <SettingRow label="作業終了音" sublabel="セッション完了時">
        <div className="flex items-center gap-2.5">
          <select
            value={sound.workEndSound}
            disabled={!sound.enabled}
            onChange={(e) =>
              updateSound({ workEndSound: e.target.value as SoundSettings['workEndSound'] })
            }
            className="rounded-[7px] border border-border bg-bg px-2.5 py-1.5 font-mono text-[12px] text-text-base outline-none disabled:opacity-40"
          >
            {SOUND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {/* T26: プレビュー再生ボタン */}
          <button
            disabled={!sound.enabled}
            onClick={() => playSound(sound.workEndSound, sound.volume)}
            className="rounded-md border border-border px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] text-muted transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            ▶
          </button>
        </div>
      </SettingRow>

      <SettingRow label="休憩終了音" sublabel="休憩完了時">
        <div className="flex items-center gap-2.5">
          <select
            value={sound.breakEndSound}
            disabled={!sound.enabled}
            onChange={(e) =>
              updateSound({ breakEndSound: e.target.value as SoundSettings['breakEndSound'] })
            }
            className="rounded-[7px] border border-border bg-bg px-2.5 py-1.5 font-mono text-[12px] text-text-base outline-none disabled:opacity-40"
          >
            {SOUND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {/* T26: プレビュー再生ボタン */}
          <button
            disabled={!sound.enabled}
            onClick={() => playSound(sound.breakEndSound, sound.volume)}
            className="rounded-md border border-border px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] text-muted transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            ▶
          </button>
        </div>
      </SettingRow>

      <hr className="border-border" />
      <GroupLabel>音量</GroupLabel>

      <div className="flex items-center gap-3">
        <span className="min-w-[14px] text-center text-[10px] text-muted">🔈</span>
        <input
          type="range"
          min={0}
          max={100}
          value={sound.volume}
          disabled={!sound.enabled}
          onChange={(e) => updateSound({ volume: Number(e.target.value) })}
          className="volume-slider flex-1 disabled:opacity-40"
          style={{
            background: `linear-gradient(to right, #e05a2b ${sound.volume}%, #2a2a2a ${sound.volume}%)`,
          }}
        />
        <span className="min-w-[14px] text-center text-[10px] text-muted">🔊</span>
        <span className="min-w-[28px] font-mono text-[12px] text-muted">{sound.volume}%</span>
      </div>

      <SettingRow label="ティック音" sublabel="タイマー中に時計の音を鳴らす">
        <Toggle checked={sound.tickEnabled} onChange={(v) => updateSound({ tickEnabled: v })} />
      </SettingRow>
    </div>
  )
}

// ── 通知タブ（T24）
function NotificationTab({
  draft,
  onChange,
}: {
  draft: Settings
  onChange: (updated: Settings) => void
}): JSX.Element {
  return (
    <div className="flex flex-col gap-5 p-6">
      <GroupLabel>通知設定</GroupLabel>

      <SettingRow label="デスクトップ通知" sublabel="セッション完了時に通知を表示する">
        <Toggle
          checked={draft.notification.enabled}
          onChange={(v) =>
            onChange({ ...draft, notification: { ...draft.notification, enabled: v } })
          }
        />
      </SettingRow>
    </div>
  )
}

// ── メイン App（T21: タブナビゲーション・T25: 保存・キャンセル）
function App(): JSX.Element {
  const [activeTab, setActiveTab] = useState<Tab>('timer')
  const [draft, setDraft] = useState<Settings | null>(null)

  useEffect(() => {
    // 初期設定を取得
    window.api.settingsGet().then((s) => setDraft(s as Settings))

    // 他ウィンドウから設定が変更された場合（未編集時のみ反映）
    const unsub = window.api.onSettingsUpdated((s) => {
      setDraft((prev) => prev ?? (s as Settings))
    })

    return () => unsub()
  }, [])

  // 設定を保存してウィンドウを閉じる（T25）
  const handleSave = async (): Promise<void> => {
    if (draft) {
      await window.api.settingsSave(draft)
      window.close()
    }
  }

  // 変更を破棄してウィンドウを閉じる（T25）
  const handleCancel = (): void => {
    window.close()
  }

  if (!draft) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface">
        <div className="font-mono text-sm text-muted">Loading...</div>
      </div>
    )
  }

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-surface text-text-base">
      {/* タブナビゲーション（T21） */}
      <div className="flex border-b border-border" style={{ background: '#141414' }}>
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={[
              'flex-1 border-b-2 py-3 text-[11px] tracking-[0.08em] transition-all',
              activeTab === key
                ? 'border-accent text-text-base'
                : 'border-transparent text-muted hover:text-text-base',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {/* タブコンテンツ */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'timer' && <TimerTab draft={draft} onChange={setDraft} />}
        {activeTab === 'sound' && <SoundTab draft={draft} onChange={setDraft} />}
        {activeTab === 'notification' && <NotificationTab draft={draft} onChange={setDraft} />}
      </div>

      {/* フッター: キャンセル / 保存（T25） */}
      <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
        <button
          onClick={handleCancel}
          className="rounded-[7px] border border-border bg-transparent px-4 py-2 font-mono text-[12px] tracking-[0.06em] text-muted transition-all hover:text-text-base"
        >
          キャンセル
        </button>
        <button
          onClick={() => {
            void handleSave()
          }}
          className="rounded-[7px] border-none bg-accent px-5 py-2 font-mono text-[12px] tracking-[0.06em] text-white transition-all hover:opacity-90"
        >
          保存
        </button>
      </div>
    </div>
  )
}

export default App
