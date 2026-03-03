# ADR: Phase7仕上げ・T33 Stepper キーボード入力・セキュリティ強化

**日付**: 2026-03-03
**対象フェーズ / 機能**: Phase 7（仕上げ）/ Phase 8（T33）/ セキュリティ
**ステータス**: 採用

---

## 背景

Phase 7 の未完タスク（T30・T32・T33）を実装し、全タスクの完了を目指した。
また、セキュリティレビューにより preload スクリプトに不要な IPC 公開が発見された。

---

## 決定内容

### T30: iconTemplate.png 作成

- Python 標準ライブラリ（struct / zlib）のみで 32×32 RGBA PNG を生成
- トマト形状の白いシルエット＋アルファチャンネルのみで構成（Template Image 要件）
- ファイル名に `Template` サフィックスを付与して macOS のダーク/ライトモード自動対応

### T32: 全体スタイリング仕上げ

- ボタングローの alpha 値を 0.3 → 0.2 に修正（モックアップの `--accent-glow` に合わせる）
- `dot-pulse` アニメーションを修正: 50% フレームを `transparent` → 色付きに変更
- `--dot-pulse-color` の hex alpha を `66`（0.4）→ `33`（0.2）に修正
- メインウィンドウの上部パディングを `pt-6`（24px）→ `pt-7`（28px）に調整
- コンテンツ間 gap を `gap-5`（20px）→ `gap-6`（24px）に調整

### T33: Stepper キーボード入力対応

- `<div>` を `<input type="number">` に変更
- フォーカス時は全選択（`e.target.select()`）で即入力できるようにする
- ブラー時に min/max でクランプして確定、無効値（NaN）の場合は直前の有効値に戻す
- Enter キーでブラーと同等の確定、Escape キーで変更を破棄

### セキュリティ強化: electronAPI 公開の削除

- `contextBridge.exposeInMainWorld('electron', electronAPI)` を削除
- `window.electron` の型定義（`index.d.ts`）も合わせて削除
- `window.api` のみを公開する最小権限の設計に統一

---

## 理由

### T30
- Pillow 等の外部ライブラリがない環境でも PNG を生成できる手法を選択
- macOS の Template Image 仕様（白＋透明のみ）に従うことで、システムモードに自動対応

### T32
- モックアップ（`docs/pomodoro-mockup.html`）の CSS 変数値との一致を優先
- パルスアニメーションのフォールバック値も `rgba(..., 0.2)` に統一

### T33
- ユーザーが直接数値を入力できると操作性が向上する（特に大きな値の設定時）
- `parseInt(value, 10)` によるパースでキーボード入力を安全にバリデーション
- `useEffect` でボタン操作による外部 `value` 変化にも追従

### セキュリティ強化
- `window.electron` はレンダラーコードで一切使われていなかった（grep で確認）
- `electronAPI` は `ipcRenderer.invoke(任意チャンネル)` を露出するため、最小権限の原則に反する
- 個人・ローカル利用のみだが、ベストプラクティスとして削除

---

## 検討した代替案

### T30: Pillow 使用
- 却下理由: 環境に依存する外部ライブラリが不要なため

### T33: `<input type="text">` を使用
- 却下理由: `type="number"` の方がモバイル的な意味論を持ち、スピンボタン非表示の CSS も標準的

### T33: onChange で即時確定
- 却下理由: 入力中に `5` と打つ途中で `50` になる等の UX 問題が発生する

---

## 結果と影響

| 変更対象 | 変更内容 |
|----------|----------|
| `resources/iconTemplate.png` | 512×512 RGB プレースホルダー → 32×32 RGBA Template Image に差し替え |
| `src/renderer/settings/App.tsx` | Stepper コンポーネントに `useState` / `useEffect` / `input[type=number]` を追加 |
| `src/renderer/main-window/App.tsx` | glow alpha, padding, gap, dot-pulse alpha を調整 |
| `src/renderer/tray-popup/App.tsx` | dot-pulse alpha を調整 |
| `src/renderer/assets/tailwind.css` | dot-pulse アニメーション定義を修正 |
| `src/preload/index.ts` | `electronAPI` インポートと公開を削除 |
| `src/preload/index.d.ts` | `ElectronAPI` インポートと `window.electron` 型定義を削除 |
| `docs/tasks.md` | T30・T32・T33 を完了（`[x]`）に更新、進捗サマリーを 33/33 に更新 |
