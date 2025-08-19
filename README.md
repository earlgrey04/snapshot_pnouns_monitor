# Snapshot pnouns DAO Proposal Monitor

pnouns DAOの新規提案をSnapshot APIで監視し、新しい提案が投稿されたときにMake.comのWebhookを通じて通知するシステムです。

## システム構成

- **UptimeRobot**: 5分間隔でVercelのAPIエンドポイントを監視
- **Vercel (Serverless Function)**: Snapshot APIをチェックし、新規提案を検出
- **Vercel KV**: 最後にチェックした提案IDを保存
- **Make.com**: 新規提案検出時にDiscord/Slackなどに通知

## セットアップ手順

### 1. Vercelプロジェクトのデプロイ

```bash
# プロジェクトをVercelにデプロイ
npx vercel

# または Vercel CLI をインストールしてから
npm i -g vercel
vercel
```

### 2. Vercel KVストレージの設定

1. [Vercelダッシュボード](https://vercel.com/dashboard)にアクセス
2. プロジェクトを選択
3. 「Storage」タブ → 「Create Database」→ 「KV」を選択
4. データベース名を入力（例: `pnouns-monitor-kv`）
5. 作成後、自動的に環境変数が設定されます

### 3. Make.comでWebhookを設定

1. [Make.com](https://www.make.com)にログイン
2. 新しいシナリオを作成
3. 「Webhooks」→「Custom webhook」を追加
4. 表示されるWebhook URLをコピー
5. 後続モジュールでDiscord、Slack等の通知設定を行う

### 4. Vercel環境変数の設定

1. Vercelダッシュボード → プロジェクト → 「Settings」→ 「Environment Variables」
2. 以下の環境変数を追加：

```
MAKE_WEBHOOK_URL=https://hook.eu1.make.com/xxxxxxxxxxxxxxxxx
```

（KV関連の環境変数は自動設定済み）

### 5. UptimeRobotの設定

1. [UptimeRobot](https://uptimerobot.com)にログイン
2. 「Add New Monitor」をクリック
3. 設定値：
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `Snapshot pnouns Monitor`
   - URL: `https://your-project.vercel.app/api/check-snapshot`
   - Monitoring Interval: `5 minutes`
4. 作成完了

## APIエンドポイント

### GET/POST `/api/check-snapshot`

pnouns DAOの最新提案をチェックし、新規提案があればWebhookを発火します。

**レスポンス例（新規提案なし）:**
```json
{
  "status": "success",
  "message": "No new proposals detected",
  "lastCheckedId": "0x123...",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

**レスポンス例（新規提案あり）:**
```json
{
  "status": "success",
  "message": "New proposal detected and notification sent: 0x456...",
  "proposal": {
    "id": "0x456...",
    "title": "Proposal Title",
    "author": "0xAuthor...",
    "created": 1704067200
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Webhook ペイロード

新規提案検出時にMake.comに送信されるデータ構造：

```json
{
  "id": "0x456...",
  "title": "Proposal Title",
  "body": "Proposal description...",
  "choices": ["For", "Against", "Abstain"],
  "start": 1704067200,
  "end": 1704153600,
  "snapshot": "18875000",
  "state": "active",
  "author": "0xAuthor...",
  "created": 1704067200,
  "link": "https://snapshot.org/#/pnounsdao.eth/proposal/0x456...",
  "space": {
    "id": "pnounsdao.eth",
    "name": "pnouns DAO"
  },
  "snapshotUrl": "https://snapshot.org/#/pnounsdao.eth/proposal/0x456...",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 開発・テスト

```bash
# 依存関係のインストール
npm install

# ローカル開発サーバー起動
npm run dev

# APIエンドポイントのテスト
curl http://localhost:3000/api/check-snapshot
```

## 監視対象

- **Space**: `pnounsdao.eth`
- **API**: Snapshot GraphQL API (`https://hub.snapshot.org/graphql`)
- **チェック間隔**: 5分（UptimeRobotによる）

## 注意事項

- 初回実行時は最新の提案IDが保存されるだけで通知は発生しません
- Makeのクレジット消費は新規提案がある時のみ発生します
- UptimeRobotとVercelは新規提案がなくても動作しますが、従量課金への影響は最小限です