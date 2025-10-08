# Sora 2 Discord Bot

Discord の Slash コマンドから Sora 2 / Sora 2 Pro に動画生成を依頼できる Bot です。`/sora2` と `/sora2pro` の 2 コマンドを提供し、プロンプトを渡すだけで動画生成ジョブを開始し、完了すると Discord 上に結果を返します。

## 必要環境

- Node.js 18 以上
- npm
- Discord Bot トークン（[Discord Developer Portal](https://discord.com/developers/applications) で発行）
- OpenAI API キー（Sora 2 API 利用権限付き）

## 初期セットアップ

1. 依存パッケージをインストールします。
   ```bash
   npm install
   ```
2. `.env.example` をコピーして `.env` を作成し、必要な値を設定します。
   ```bash
    cp .env.example .env
   ```
   - `DISCORD_TOKEN`: Bot のトークン
   - `DISCORD_APP_ID`: アプリケーション ID
   - `DISCORD_GUILD_ID`: 任意。指定するとそのギルド限定で Slash コマンドを登録します（開発時に便利）
   - `SORA_API_KEY`: OpenAI API キー
   - `SORA_DEFAULT_SECONDS` / `SORA_DEFAULT_SIZE`: デフォルトの動画長・解像度
   - `SORA_POLL_INTERVAL_MS`: ジョブ進捗をポーリングする間隔（ミリ秒）
   - `SORA_POLL_TIMEOUT_MS`: 完了待ちの最大時間（ミリ秒）
   - `DISCORD_ATTACHMENT_SIZE_MB`: 動画サイズがこの値を超えた場合は Discord に添付しません

## Slash コマンドの登録

Slash コマンドはアプリケーションごとに登録が必要です。環境変数を設定した状態で以下を実行します。

```bash
npm run register-commands
```

- `DISCORD_GUILD_ID` を指定している場合は該当ギルドにのみ登録され、反映が即座に行われます。
- 未指定の場合はグローバル登録になり、最大で 1 時間程度反映に時間がかかります。

## ローカル実行

開発時はウォッチモードで起動できます。

```bash
npm run dev
```

本番と同じ設定で起動したい場合は次を利用します。

```bash
npm run start
```

## コマンド解説

- `/sora2 prompt:<文字列> [seconds:<1-60>] [size:<解像度>] [private:true|false]`
  - `sora-2` モデルで高速生成します。
- `/sora2pro prompt:<文字列> [seconds:<1-60>] [size:<解像度>] [private:true|false]`
  - `sora-2-pro` モデルで高品質生成します。
- `private` を `true` にすると自分のみに見えるメッセージ（ephemeral）で返信します。

コマンド実行後は以下のフローで処理されます。

1. Sora API に `POST /videos` を呼び出してジョブを作成。
2. `GET /videos/{id}` を一定間隔でポーリングし進捗を取得。
3. 完了したら `GET /videos/{id}/content` で MP4 をダウンロードし、Discord に添付。
4. サイズが `DISCORD_ATTACHMENT_SIZE_MB` を超える場合はリンクを返せないため、その旨を通知します。

## Railway へのデプロイ手順（例）

1. Railway で新しいプロジェクトを作成し、GitHub リポジトリと連携します。
2. Service のデプロイコマンドとして `npm install` → `npm run start` が実行されるように設定します。
   - Railway の `Start Command` に `npm run start` を指定してください。
3. 「Variables」タブで `.env` と同じ値をすべて登録します。
4. デプロイ後、Bot がオンラインになると Discord 上で Slash コマンドが利用できるようになります。
   - コマンド定義を更新した場合は再度 `npm run register-commands` をローカルか Railway のワンショット実行で呼び出してください。

## 注意事項

- Sora API は 18 歳未満向け安全性ガイドライン・著作権・肖像権の制約があります。違反しているとジョブが失敗します。
- 動画生成時間は数分に渡ることがあります。タイムアウトを超えた場合はジョブ ID を元に管理者が状況を確認してください。
- Discord の添付制限（8MB〜25MB）により直接動画を返せないケースがあります。長尺や高解像度が必要な場合は外部ストレージを用意する運用を検討してください。
- Webhook で完了通知を受け取りたい場合は API 仕様に従って追加実装してください。本プロジェクトではポーリング方式にしています。

## 開発支援

- 型チェック: `npm run typecheck`
- ログレベルは環境変数 `LOG_LEVEL` で制御できます。開発時は `debug` にすると詳細ログが得られます。
