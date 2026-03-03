# 開発タスク一覧

## 凡例

- `[ ]` 未着手 / `[x]` 完了 / `[-]` 対象外・スキップ
- **依存**: そのタスクを開始するために完了している必要があるタスクID

---

## Phase 0 — プロジェクト初期設定

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T01 | electron-vite + React + TypeScript プロジェクト初期化 | — | `[x]` |
| T02 | Tailwind CSS 導入・カスタムテーマ設定（カラー変数・フォント） | T01 | `[x]` |
| T03 | ESLint / Prettier 設定 | T01 | `[x]` |
| T04 | マルチウィンドウ用ディレクトリ構成・エントリポイント作成 | T01 | `[x]` |
| T05 | electron-builder macOS向けビルド設定 | T01 | `[x]` |

### T01 詳細
electron-vite の公式テンプレート（`react-ts`）でプロジェクト初期化。
```bash
pnpm create @quick-start/electron@latest . -- --template react-ts
```
`package.json` の `name`、`productName`、`version` を設定する。

### T02 詳細
Tailwind CSS v3 を導入し、モックアップのデザイントークンを `tailwind.config.ts` のカスタムカラー・フォントとして定義する。

```
--bg: #0e0e0e        → colors.bg
--surface: #181818   → colors.surface
--surface2: #1f1f1f  → colors.surface2
--border: #2a2a2a    → colors.border
--text: #e8e4dc      → colors.text-base
--text-muted: #6b6760 → colors.muted
--accent: #e05a2b    → colors.accent (作業フェーズ)
--break: #2b7ae0     → colors.break (休憩フェーズ)
```

フォント: `DM Mono`（英数字）、`Shippori Mincho`（日本語）

### T04 詳細
以下の構成を作成する（electron-vite のマルチウィンドウ対応）:
```
src/
├── main/
│   ├── index.ts        # メインプロセスエントリ
│   ├── tray.ts         # Tray管理
│   ├── timer.ts        # タイマーロジック
│   └── store.ts        # 設定永続化
├── renderer/
│   ├── main-window/    # メインウィンドウ
│   ├── tray-popup/     # ドロップダウンパネル
│   └── settings/       # 設定ウィンドウ
└── shared/
    └── types.ts        # 共通型定義
resources/
└── iconTemplate.png    # メニューバーアイコン
```

---

## Phase 1 — 共通基盤

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T06 | 共通型定義 (`src/shared/types.ts`) | T04 | `[x]` |
| T07 | electron-store 設定スキーマ実装 (`src/main/store.ts`) | T06 | `[x]` |
| T08 | メインプロセス タイマーロジック (`src/main/timer.ts`) | T06 | `[x]` |
| T09 | IPC チャンネル定義・ハンドラー登録 (`src/main/index.ts`) | T07, T08 | `[x]` |

### T06 詳細
```typescript
// 主要な型
type TimerMode = 'focus' | 'short-break' | 'long-break'
type TimerStatus = 'idle' | 'running' | 'paused'

interface TimerState {
  mode: TimerMode
  status: TimerStatus
  remaining: number    // 残り秒数
  session: number      // 現在のセッション番号 (1始まり)
  totalSessions: number
}

interface Settings {
  focusDuration: number       // 分 (デフォルト: 25)
  shortBreakDuration: number  // 分 (デフォルト: 5)
  longBreakDuration: number   // 分 (デフォルト: 15)
  sessionsUntilLongBreak: number // (デフォルト: 4)
  autoStart: boolean          // (デフォルト: false)
  sound: SoundSettings
  notification: NotificationSettings
}

interface SoundSettings {
  enabled: boolean
  workEndSound: 'beep-high' | 'beep-low' | 'double-beep'
  breakEndSound: 'beep-high' | 'beep-low' | 'double-beep'
  volume: number    // 0〜100
  tickEnabled: boolean
}

interface NotificationSettings {
  enabled: boolean
}

interface Stats {
  dailySessions: Record<string, number>  // 'YYYY-MM-DD' → 完了セッション数
  weeklyMinutes: Record<string, number>  // 'YYYY-WW' → 累計作業分数
}
```

### T08 詳細
`setInterval`（1秒）でカウントダウン。タイマーの状態はメインプロセスで一元管理し、変更時に全レンダラーへ `timer:state-updated` で通知する。

**状態遷移**:
- `idle` → `start` → `running`
- `running` → `pause` → `paused`
- `paused` → `resume` → `running`
- `running` → 残り0 → 自動遷移（次モードへ）または `idle`
- どの状態からも `reset` → `idle`

### T09 詳細
**レンダラー → メイン (invoke)**:
- `timer:start`, `timer:pause`, `timer:resume`, `timer:reset`, `timer:skip`
- `settings:get`, `settings:save`
- `window:open-settings`, `window:open-main`

**メイン → レンダラー (send)**:
- `timer:state-updated` — タイマー状態変化を全ウィンドウへブロードキャスト

---

## Phase 2 — メインウィンドウ

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T10 | メインウィンドウ 基本レイアウト・ウィンドウ設定 | T09 | `[x]` |
| T11 | モードタブ（作業 / 短い休憩 / 長い休憩） | T10 | `[x]` |
| T12 | SVGサークルプログレスバー | T10 | `[x]` |
| T13 | タイマー時刻表示・フェーズラベル | T12 | `[x]` |
| T14 | 操作ボタン（リセット / 開始・一時停止 / スキップ） | T13 | `[x]` |
| T15 | セッションドット表示 | T10 | `[x]` |
| T16 | 統計セクション（今日 / 今週 / 今日の計） | T10, T29 | `[x]` |

### T10 詳細
`BrowserWindow` のサイズは `width: 320, height: 520` 程度。`resizable: false`。タイトルバーはカスタム（標準ボタン非表示）またはシステムデフォルトのどちらかを選択する。

### T12 詳細
SVG `<circle>` の `stroke-dashoffset` を残り時間の割合で動的に変化させる。
- 半径 r=90, 円周 = 2π×90 ≈ 565
- `dashoffset = 565 × (remaining / totalSeconds)`
- フェーズに応じてストロークカラーを切り替え（作業: `accent`、休憩: `break`）

---

## Phase 3 — メニューバー・ドロップダウン

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T17 | Tray アイコン・タイトル表示・インジケーター | T09 | `[x]` |
| T18 | Dock 非表示 (`app.dock.hide()`) | T09 | `[x]` |
| T19 | ドロップダウンパネル ウィンドウ作成・位置制御 | T17 | `[x]` |
| T20 | ドロップダウン UI（時刻・フェーズ・プログレス・ボタン・ドット・フッター） | T19 | `[x]` |

### T17 詳細
- `iconTemplate.png` を Template Image として使用（macOS のダーク/ライトモード自動対応）
- `tray.setTitle()` で `🍅 MM:SS` を表示
- タイマー動作中は animated インジケーターを表示（アイコンまたはタイトル文字列で表現）

### T19 詳細
`BrowserWindow` を `frame: false`, `alwaysOnTop: true` で作成。Tray クリック時にアイコン直下に表示し、フォーカスを失ったら非表示にする。

---

## Phase 4 — 設定ウィンドウ

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T21 | 設定ウィンドウ作成・タブナビゲーション | T09 | `[x]` |
| T22 | タイマータブ UI・ロジック（Stepper コンポーネント） | T21 | `[x]` |
| T23 | サウンドタブ UI（セレクト / プレビューボタン / 音量スライダー / トグル） | T21, T26 | `[x]` |
| T24 | 通知タブ UI | T21 | `[x]` |
| T25 | 設定の保存・キャンセル・IPC連携 | T22, T23, T24 | `[x]` |

### T22 詳細
Stepper コンポーネントは `−` / `＋` ボタンで数値を増減する再利用コンポーネントとして実装。`min`/`max`/`step`/`unit` をプロパティとして受け取る。

---

## Phase 5 — サウンド・通知

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T26 | Web Audio API サウンドエンジン（3種類のビープ音 + プレビュー） | T04 | `[x]` |
| T27 | ティック音（毎秒）実装 | T26 | `[x]` |
| T28 | macOS デスクトップ通知 | T09 | `[x]` |

### T26 詳細
外部ファイル不要。`AudioContext` + `OscillatorNode` + `GainNode` でビープ音を生成する。

| 種類 | 実装方針 |
|------|---------|
| ビープ（高） | 880Hz, 0.3s |
| ビープ（低） | 440Hz, 0.3s |
| ダブルビープ | 660Hz, 0.15s × 2 (50ms間隔) |

レンダラー側（`main-window` または専用ユーティリティ）で実装し、Tray ポップアップからはIPCで再生指示。

---

## Phase 6 — 統計

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T29 | セッション完了の統計記録・集計ロジック | T07, T08 | `[x]` |

### T29 詳細
作業セッション完了時に `electron-store` の統計データを更新する。集計は「今日（`YYYY-MM-DD`）」と「今週（ISO週番号）」単位で行う。合計作業時間は分単位で記録し、`h` 表示に変換する。

---

## Phase 7 — 仕上げ

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T30 | メニューバー用 `iconTemplate.png` 作成 | — | `[x]` |
| T31 | ウィンドウ動作の調整（位置・リサイズ不可・最小化非対応等） | T10, T19, T21 | `[x]` |
| T32 | 全体スタイリング仕上げ（モックアップとの差分修正） | 全Phase | `[x]` |

---

## Phase 8 — 機能改善

| ID | タスク | 依存 | 状態 |
|----|--------|------|------|
| T33 | Stepper のキーボード入力対応（設定ウィンドウ タイマータブ） | T22 | `[x]` |

### T33 詳細

設定ウィンドウのタイマータブにある Stepper コンポーネントで、数値をキーボードから直接入力できるようにする。

- 中央の数値表示を `<div>` から `<input type="number">` に変更する
- フォーカス時はキーボード入力を受け付け、ブラー時に min/max の範囲内にクランプして確定する
- `−` / `＋` ボタンによる操作は既存のまま維持する
- 無効値（範囲外・非数値）を入力した場合はブラー時に直前の有効値に戻す

---

## 依存グラフ（概略）

```
T01 → T02, T03, T04, T05
T04 → T06
T06 → T07, T08
T07, T08 → T09
T09 → T10, T17, T18, T21, T28
T10 → T11, T12, T15, T16
T12 → T13 → T14
T09, T17 → T19 → T20
T21 → T22, T23, T24 → T25
T04 → T26 → T27
T26 → T23（音プレビューに必要）
T07, T08 → T29
T29 → T16（統計表示に必要）
全体 → T32
```

---

## 進捗サマリー

| Phase | 完了 / 合計 |
|-------|-------------|
| 0 プロジェクト初期設定 | 5 / 5 |
| 1 共通基盤 | 4 / 4 |
| 2 メインウィンドウ | 7 / 7 |
| 3 メニューバー | 4 / 4 |
| 4 設定ウィンドウ | 5 / 5 |
| 5 サウンド・通知 | 3 / 3 |
| 6 統計 | 1 / 1 |
| 7 仕上げ | 3 / 3 |
| 8 機能改善 | 1 / 1 |
| **合計** | **33 / 33** |
