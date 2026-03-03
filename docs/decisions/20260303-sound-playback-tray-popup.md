# ADR: サウンド再生をtrayPopupへ移動

**日付**: 2026-03-03
**対象フェーズ / 機能**: サウンド再生バグ修正
**ステータス**: 採用

---

## 背景

タイマーのセッション完了時に鳴るサウンドが、メインウィンドウを閉じた状態では再生されない不具合があった。

原因は設計上の問題で、サウンド再生が `main-window/App.tsx`（レンダラープロセス）に依存していたため。
メインプロセスから `sound:play` IPCをブロードキャストしても、メインウィンドウが存在しなければ受け取るウィンドウがなかった。

```
timer.ts（タイムアップ）→ broadcast('sound:play') → BrowserWindow.getAllWindows()
→ メインウィンドウが閉じていると受信者がいない → 無音
```

## 決定内容

- `sound:play` IPCリスナーを `main-window/App.tsx` から削除し、`tray-popup/App.tsx` へ移動する
- 同時に `main-window/App.tsx` の `settingsRef` と関連 `useEffect` も削除する

## 理由

`trayPopup` はアプリ起動時に `createTrayPopup()` で生成され、フォーカスを失うと `hide()` されるだけで `destroy()` されない。
つまり `BrowserWindow.getAllWindows()` に常に含まれており、常に `sound:play` IPCを受け取ることができる。
既存の `sound.ts`（Web Audio API ベース）をそのまま再利用でき、変更が最小限で済む。

## 検討した代替案

| 案 | 却下理由 |
|----|---------|
| 案B: 専用バックグラウンドウィンドウを作成 | 新規ファイルが増えるが得られる利点は同等。trayPopup で十分 |
| 案C: メインプロセスで `afplay` コマンドを使用 | Web Audio API の設計を捨てる必要があり変更量が大きい。音源ファイル管理も必要になる |

## 結果と影響

- `src/renderer/tray-popup/App.tsx`: `playSound` import・`settingsRef`・`onSoundPlay` リスナーを追加
- `src/renderer/main-window/App.tsx`: `playSound` import・`settingsRef`・`onSoundPlay` リスナーを削除
- メインウィンドウの開閉状態によらずサウンドが再生されるようになった
- 二重再生の問題も解消（以前は両ウィンドウが開いていると2回鳴る可能性があった）
