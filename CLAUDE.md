# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

macOS向けポモドーロタイマーアプリ。メニューバーに常駐し、Dockには表示しない。個人使用・ローカル実行のみ（配布なし）。

**技術スタック**: Electron 28+ / React 18 / TypeScript / Tailwind CSS / electron-vite / electron-builder / electron-store
**パッケージマネージャー**: pnpm

## ビルド・開発コマンド

プロジェクト初期化後は以下のコマンドを使用する（electron-viteの標準構成）：

```bash
pnpm install         # 依存関係インストール
pnpm dev             # 開発サーバー起動（ホットリロード）
pnpm build           # プロダクションビルド
pnpm preview         # ビルド済みアプリのプレビュー
pnpm lint            # ESLintチェック
pnpm typecheck       # TypeScript型チェック
```

## アーキテクチャ

### Electronプロセス分割

メインプロセスとレンダラープロセスの責務を明確に分ける。

**メインプロセス** (`src/main/`):
- `index.ts` — アプリ起動、ウィンドウ管理、IPCハンドラー登録
- `tray.ts` — メニューバーアイコン・ドロップダウンパネル管理
- `timer.ts` — タイマーロジック（`setInterval`ベース）
- `store.ts` — `electron-store`による設定永続化

**レンダラープロセス** (`src/renderer/`): 3つの独立したウィンドウ
- `main-window/` — メインウィンドウ（サークルタイマー・統計表示）
- `tray-popup/` — メニューバークリック時のドロップダウンパネル
- `settings/` — 設定ウィンドウ（タイマー・サウンド・通知の3タブ）

**共有型定義** (`src/shared/types.ts`): プロセス間で共有するTypeScript型

### IPC通信パターン

タイマー状態はメインプロセスで管理し、レンダラーへIPCで通知する。

```
MainProcess (timer.ts) --[ipcMain]--> Renderer (各ウィンドウ)
Renderer (操作ボタン) --[ipcRenderer.invoke]--> MainProcess
```

### サウンド生成

外部音声ファイルは使用しない。Web Audio APIでレンダラー側からビープ音を生成する（「ビープ高」「ビープ低」「ダブルビープ」の3種類）。

### メニューバー常駐

`app.dock.hide()` でDockを非表示にし、`Tray` クラスでメニューバーに常駐。アイコンは `iconTemplate.png`（Template Image形式）を使用。タイトルに残り時間を表示（例: `🍅 18:45`）。

## 設定永続化

`electron-store` を使用。設定スキーマ（デフォルト値）:
- 作業時間: 25分、短い休憩: 5分、長い休憩: 15分
- 長い休憩までのセッション数: 4回
- セッション自動開始: OFF
- サウンドON/OFF、音量、ティック音ON/OFF
- 通知ON/OFF

## ブランチ戦略

- PRのマージ先は常に `develop`（`main` への直接マージ禁止）
- ブランチ命名: `feature/xxx`、`fix/xxx`、`docs/xxx`

## UIデザイン方針

`docs/pomodoro-mockup.html` がデザインの参照元。ダーク・ミニマルなデザイン、DM Mono（英数字）+ Shippori Mincho（日本語）フォント、オレンジアクセントカラー。
