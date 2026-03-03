# ADR: 本番ビルドのレンダラーパス修正と pnpm hoisted 設定

**日付**: 2026-03-03
**対象フェーズ / 機能**: ビルド設定 / 本番パッケージング
**ステータス**: 採用

---

## 背景

`pnpm build:mac` でビルドした `.app` を実行したときに 2 つの問題が発生した。

1. **画面が真っ白になる**: `BrowserWindow.loadFile()` に指定したパスが実際の出力先と一致していなかった。
2. **`Cannot find module 'conf'` エラー**: `electron-store` の依存パッケージ `conf` が asar に含まれなかった。

## 決定内容

- `src/main/index.ts` および `src/main/tray.ts` の本番用 `loadFile` パスを electron-vite の実際の出力先に修正する。
- プロジェクトルートに `.npmrc` を作成し `node-linker=hoisted` を設定する。

## 理由

### loadFile パスの修正

electron-vite はマルチウィンドウ構成のレンダラーを各エントリ名のサブディレクトリに出力する。

| ウィンドウ | 誤ったパス | 正しいパス |
|-----------|-----------|-----------|
| main-window | `../renderer/main_window.html` | `../renderer/main-window/index.html` |
| settings | `../renderer/settings.html` | `../renderer/settings/index.html` |
| tray-popup | `../renderer/tray_popup.html` | `../renderer/tray-popup/index.html` |

開発時は `loadURL` で dev サーバーを参照するため問題が顕在化せず、本番ビルドで初めて発覚した。

### node-linker=hoisted の追加

pnpm はデフォルトで依存パッケージを `.pnpm/` 仮想ストアに格納し、間接依存（`electron-store` → `conf`）をルート `node_modules` に展開しない。electron-builder はルートの `node_modules` を走査して asar に含めるパッケージを決定するため、`conf` が asar から漏れてしまった。

`node-linker=hoisted` を指定することで pnpm が npm/yarn と同様のフラット構造で `node_modules` を展開し、electron-builder が全依存パッケージを正しく検出できるようになる。

## 検討した代替案

- **`conf` を `dependencies` に直接追加する**: 間接依存を明示的に宣言する回避策だが、`electron-store` のバージョンアップで `conf` 以外の間接依存が増えるたびに手動対応が必要になるため却下。
- **`electron-store` をバンドルに含める（externalizeDepsPlugin の除外対象から外す）**: ネイティブモジュールでないため技術的には可能だが、electron-vite の推奨構成から外れるため却下。

## 結果と影響

- `.npmrc` の追加により `pnpm install` 後の `node_modules` 構造がフラットになる。
- 3 ウィンドウすべての本番ビルドで正しく HTML が読み込まれるようになった。
- 開発時（`pnpm dev`）の動作には影響しない。
