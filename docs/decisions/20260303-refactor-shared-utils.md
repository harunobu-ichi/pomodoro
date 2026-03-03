# ADR: 共通ユーティリティ抽出と重複コード・不要処理の除去

**日付**: 2026-03-03
**対象フェーズ / 機能**: 全体リファクタリング（simplify）
**ステータス**: 採用

---

## 背景

コードベース全体に対して simplify レビューを実施した結果、以下の問題が複数発見された。

1. `formatTime` 関数が `tray.ts` / `main-window/App.tsx` / `tray-popup/App.tsx` の3箇所に完全重複
2. `getTotalSeconds` が2レンダラーに重複
3. 日付・週キー生成関数（`formatDateKey` / `formatWeekKey`）がメインプロセスとレンダラーに分散
4. `tray-popup/App.tsx` が UI で使用しない `stats` を IPC 取得・購読していた
5. `timer.ts` の `handleSessionComplete` 連鎖で `getSettings()` が最大4回呼ばれていた
6. `index.ts` の settings 保存ハンドラーで `getSettings()` を2回呼んでいた
7. ウィンドウへのブロードキャストループが3箇所に重複
8. `tray.ts` に未使用の `getTrayPopup()` エクスポートが残存
9. `preload/index.ts` に `contextIsolation: true` が保証されているにもかかわらず到達不可能な `else` ブランチが存在

## 決定内容

- `src/shared/utils.ts` を新規作成し、プロセス横断で共有するユーティリティ関数を集約する
  - `formatTime` / `getTotalSeconds` / `formatDateKey` / `formatWeekKey`
- 各ファイルのローカル重複定義を削除し、`shared/utils.ts` からの import に統一する
- `tray-popup/App.tsx` から未使用の stats 関連コード（state・IPC 呼び出し・リスナー）を削除する
- `timer.ts` の `advance()` と `getDurationForMode()` を settings 引数で受け取る設計に変更し、呼び出し元で1度だけ `getSettings()` を呼ぶようにする
- `index.ts` に `broadcast()` ヘルパーを導入してウィンドウループの重複を除去する
- `settings:save` ハンドラーでは `validated` をそのまま使い、`getSettings()` の二重呼び出しを解消する
- `getTrayPopup()` 未使用エクスポートを削除する
- `preload/index.ts` の到達不可能な `else` ブランチを削除する

## 理由

### `src/shared/utils.ts` への集約
`src/shared/types.ts` がすでにメイン・レンダラー双方から import されており、同ディレクトリに純粋関数を追加するのが最も自然。`electron-vite` のビルド構成上、`src/shared/` はメイン・レンダラー双方から参照可能。

### `getSettings()` 呼び出し削減
`electron-store` v8 はメモリキャッシュを持つため実際のディスク I/O は少ないが、同一コンテキスト内で複数回呼ぶ設計は「設定を1度だけ読んで処理を完結させる」という意図をコードから読み取りにくくする。引数で渡す設計にすることでコードの意図が明確になる。

### `broadcast()` ヘルパー導入
ウィンドウへの送信パターン（`getAllWindows()` → `isDestroyed()` チェック → `send()`）が3箇所に分散しており、チャンネル名やペイロードの変更時に漏れが生じるリスクがあった。

## 検討した代替案

| 代替案 | 却下理由 |
|--------|---------|
| `src/renderer/utils.ts` に共通化（レンダラーのみ） | `formatTime` はメインプロセスの `tray.ts` でも使用するため共有には不十分 |
| `timer.ts` の `getSettings()` キャッシュをクラスフィールドに持つ | 設定変更後の `applySettings()` で更新する複雑さが増す。引数渡しの方がシンプル |
| `broadcast()` を別ファイルに分離 | 2〜3ウィンドウ程度の規模で過剰。`index.ts` 内のヘルパーで十分 |
| `tray-popup` の stats を将来用にコメントアウト残存 | デッドコードとして残すより、必要になった時点で実装する方が明確 |

## 結果と影響

- `src/shared/utils.ts` が新規追加され、メイン・レンダラー双方から参照される依存関係が生まれた
- `tray.ts` の `getTrayPopup()` 削除により、外部からトレイポップアップへの直接参照ができなくなった（`BrowserWindow.getAllWindows()` 経由でアクセス可能）
- `timer.ts` の `advance()` / `getDurationForMode()` のシグネチャが変わったため、将来これらを直接呼ぶコードがある場合は引数追加が必要
- 変更後も型チェック（`pnpm typecheck`）・ESLint（`pnpm lint`）がすべてパスすることを確認済み
