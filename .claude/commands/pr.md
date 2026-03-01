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

### 4. PRタイトルとSummaryを生成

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

## Test plan

- [ ] <検証項目を具体的に列挙>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### 5. 完了報告

作成したPRのURLをユーザーに報告する。
