# ADR: 設定ウィンドウ・サウンド・通知の実装方針

**日付**: 2026-03-03
**対象フェーズ**: Phase 4〜6 + T31（T21〜T29, T31）
**ステータス**: 採用

---

## 背景

Phase 4〜6 では以下の機能を実装する必要があった：

- 設定ウィンドウ（タイマー / サウンド / 通知の3タブ）
- Web Audio API によるビープ音生成
- タイマー動作中のティック音
- macOS デスクトップ通知
- セッション完了時のサウンド再生トリガー

複数のレンダラーウィンドウ（main-window / tray-popup / settings）が存在するため、サウンドエンジンの配置とトリガー方法の設計が必要だった。

---

## 決定内容

### 1. サウンドエンジンを共有ユーティリティとして配置

`src/renderer/sound.ts` に `playSound(type, volume)` と `playTick(volume)` を実装し、各レンダラーウィンドウから直接 import して使用する。

### 2. セッション完了音のトリガーは IPC イベント経由

メインプロセスがセッション完了を検知したとき、`sound:play` IPC イベントを全ウィンドウにブロードキャストし、main-window がそれを受け取って再生する。

### 3. 設定ウィンドウは単一ファイルで実装

`src/renderer/settings/App.tsx` に全タブ（タイマー / サウンド / 通知）・共通コンポーネント（Stepper / Toggle）・保存ロジックをまとめて実装する。

### 4. ティック音は main-window の useEffect で制御

`prevRemainingRef` で直前の残り秒数を保持し、`remaining` が変化した瞬間（= 1秒経過）かつ `status === 'running'` のときにティック音を再生する。

---

## 理由

### サウンドエンジンを共有ユーティリティに置いた理由

- `src/renderer/` 配下に置くことで、main-window・settings どちらからも import 可能
- settings のプレビューボタンが `playSound()` を直接呼び出せるため、IPC の往復が不要
- 各レンダラーは独自の `AudioContext` を持てるため、ウィンドウ間の干渉がない

### IPC イベント（`sound:play`）を使った理由

- タイマーのカウントダウン完了は `remaining === 0` の瞬間だが、レンダラーはその状態を確実に観測できない（メインプロセスが即座に次モードへ遷移するため）
- メインプロセスの `onSessionCompleted` コールバックでトリガーする方が確実

### 設定ウィンドウを1ファイルにまとめた理由

- タブ数が3つと少なく、コンポーネントの再利用性が低い
- ファイル分割するとコンポーネント間の `draft` 状態受け渡しが複雑になる
- 1ファイルで完結させることで見通しが良い

---

## 検討した代替案

### A. サウンドエンジンを main-window 専用として配置

- `src/renderer/main-window/sound.ts` に置く案
- settings のプレビューボタンが使えなくなる（または IPC 経由が必要になる）ため採用しなかった

### B. セッション完了音を tray-popup でも再生する

- tray-popup も `onSoundPlay` を受け取れるが、main-window が開いている場合に二重再生になる
- 今回は main-window のみで再生することとし、将来的に main-window が閉じている場合の対応は T32 以降で検討

### C. ティック音をメインプロセスから IPC で指示する

- メインプロセスの `setInterval` 毎秒ごとに `tick:play` をブロードキャストする案
- IPC オーバーヘッドが毎秒発生するため採用しなかった。レンダラー側で `remaining` 変化を検知する方が軽量

### D. 設定ウィンドウをタブごとにファイル分割する

- `TimerTab.tsx` / `SoundTab.tsx` / `NotificationTab.tsx` に分割する案
- コンポーネント数が少なくオーバーエンジニアリングになるため採用しなかった

---

## 結果と影響

- `src/renderer/sound.ts` が renderer の共有ユーティリティとして追加された
- preload に `onSoundPlay` チャンネルが追加され、IPC チャンネル数が1増加
- main-window の `App.tsx` に `useRef` と追加の `useEffect` が2つ追加された
- T29（統計記録）は Phase 1〜2 の `store.ts` 実装時にすでに完成していたことを確認
- T30（アイコン画像）・T32（スタイリング仕上げ）は実機確認が必要なため未着手
