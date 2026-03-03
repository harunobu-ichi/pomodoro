# PR作成コマンド

現在のブランチの変更を `develop` ブランチに向けたPRとして作成する。

> **重要**: PRのマージ先は常に `develop` ブランチとする。`main` ブランチへの直接マージは行わない。`main` へのマージは `develop` からのリリースフローでのみ行う。

## 手順

以下を順番に実行してください。

### 1. 現状確認

以下をすべて並行して取得する:
- `git status` — 未コミットの変更がないか確認
- `git branch --show-current` — 現在のブランチ名を取得
- `git log develop..HEAD --oneline` — developからの差分コミット一覧
- `git diff develop...HEAD` — developからの全差分
- `gh pr list --head $(git branch --show-current) --json number,baseRefName,url` — 既存PRの確認

### 2. 未コミット変更がある場合

`git status` で未コミット変更が検出された場合は、作業を中断してユーザーに報告し、先にコミットするよう促す。

### 3. 既存PRの処理

`gh pr list` の結果で **`baseRefName` が `main` のPRが存在する場合**、`gh pr close <number>` でクローズする。

`develop` ベースのPRがすでに存在する場合は、URLをユーザーに報告して処理を終了する。

### 4. ADR作成

このセッションの実装判断を以下のパスに保存する:

```
docs/decisions/$(date +%Y%m%d)-{実装内容の短い名前}.md
```

**フォーマット**:

```markdown
# ADR: {タイトル}

**日付**: YYYY-MM-DD
**対象フェーズ / 機能**: ...
**ステータス**: 採用

---

## 背景

なぜこの判断が必要だったか。解決すべき課題や制約を記述する。

## 決定内容

採用した実装方針を箇条書きで列挙する。

## 理由

各決定の根拠を説明する。

## 検討した代替案

採用しなかった案とその却下理由を記述する。

## 結果と影響

実装によって生じたファイル・IPC・依存関係などへの影響を記述する。
```

### 5. コミット作成

ADRファイルをステージングして Conventional Commits 形式でコミットする:

```bash
git add docs/decisions/<ファイル名>.md
git commit -m "docs: <実装内容> の実装判断を ADR として記録"
```

### 6. PRタイトルとSummaryを生成

developからの差分コミットと変更内容を分析して、以下のフォーマットでPRを作成する:

```
gh pr create \
  --title "<タイトル>" \
  --base develop \
  --body "..."
```

**タイトル規則**: `feat:` / `fix:` / `docs:` などのConventional Commitsプレフィックス＋日本語の概要（70文字以内）

**bodyフォーマット**:

```markdown
## Summary

- <変更点を箇条書きで3点程度>

## 実装判断（ADR）

[`docs/decisions/YYYYMMDD-{名前}.md`](./docs/decisions/YYYYMMDD-{名前}.md) に記録しています。

**議論サマリー**:

| 判断 | 採用した方針 | 却下した代替案 |
|------|-------------|--------------|
| ... | ... | ... |

## Test plan

- [ ] <検証項目を具体的に列挙>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### 7. 完了報告

作成したPRのURLをユーザーに報告する。
