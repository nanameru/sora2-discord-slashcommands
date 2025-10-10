# Sora 2 & GPT-5 Discord Bot

Discord の Slash コマンドから Sora 2 動画生成と GPT-5 チャットを利用できる Bot です。以下のコマンドを提供します：

- **Sora 2**: `/sora2` - 動画生成
- **GPT-5**: `/gpt5`, `/gpt5mini`, `/gpt5nano` - AI チャット（推論モデル）

プロンプトを渡すだけで動画生成ジョブを開始したり、GPT-5 による高度な推論回答を得られます。

## 必要環境

- Node.js 18 以上
- npm
- Discord Bot トークン（[Discord Developer Portal](https://discord.com/developers/applications) で発行）
- OpenAI API キー（Sora 2 / GPT-5 API 利用権限付き）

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
   - `SORA_API_KEY`: OpenAI API キー（Sora用）
   - `OPENAI_API_KEY`: OpenAI API キー（GPT-5用）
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

### Sora 2 動画生成

- `/sora2 prompt:<文字列> [seconds:<1-60>] [size:<解像度>] [private:true|false]`
  - `sora-2` モデルで高速生成します。
- `private` を `true` にすると自分のみに見えるメッセージ（ephemeral）で返信します。

コマンド実行後は以下のフローで処理されます。

1. Sora API に `POST /videos` を呼び出してジョブを作成。
2. `GET /videos/{id}` を一定間隔でポーリングし進捗を取得。
3. 完了したら `GET /videos/{id}/content` で MP4 をダウンロードし、Discord に添付。
4. サイズが `DISCORD_ATTACHMENT_SIZE_MB` を超える場合はリンクを返せないため、その旨を通知します。

### GPT-5 チャット（推論モデル）

- `/gpt5 prompt:<文字列> [reasoning:<minimal|low|medium|high>] [verbosity:<low|medium|high>] [private:true|false]`
  - **GPT-5**: 最も高性能なモデル（複雑な推論、コード生成、マルチステップタスクに最適）
  
- `/gpt5mini prompt:<文字列> [reasoning:<minimal|low|medium|high>] [verbosity:<low|medium|high>] [private:true|false]`
  - **GPT-5-mini**: コスト最適化されたモデル（速度とコストのバランス）
  
- `/gpt5nano prompt:<文字列> [reasoning:<minimal|low|medium|high>] [verbosity:<low|medium|high>] [private:true|false]`
  - **GPT-5-nano**: 高速モデル（シンプルな指示追従や分類タスクに最適）

#### パラメータ説明

- `reasoning`: 推論の深さを制御
  - `minimal`: 最小限の推論（最速）
  - `low`: 低推論
  - `medium`: 中程度の推論（推奨・デフォルト）
  - `high`: 高推論（複雑なタスク向け）

- `verbosity`: 出力の詳細度を制御
  - `low`: 簡潔な回答
  - `medium`: 標準的な回答（デフォルト）
  - `high`: 詳細な回答

- `private`: `true` にすると自分のみに見えるメッセージで返信

#### 使用例

```
/gpt5 prompt:Pythonでフィボナッチ数列を生成するコードを書いてください reasoning:low verbosity:medium
```

```
/gpt5mini prompt:この問題を解いてください: 2x + 5 = 15 reasoning:minimal
```

#### Discordリプライ機能

GPT-5コマンドは、チャンネル内の直前のメッセージを自動的に参照してコンテキストとして利用します。これにより、以前のメッセージの内容について質問したり、会話の流れを継続したりすることができます。

## Railway へのデプロイ手順（例）

1. Railway で新しいプロジェクトを作成し、GitHub リポジトリと連携します。
2. Service のデプロイコマンドとして `npm install` → `npm run start` が実行されるように設定します。
   - Railway の `Start Command` に `npm run start` を指定してください。
3. 「Variables」タブで `.env` と同じ値をすべて登録します。
4. デプロイ後、Bot がオンラインになると Discord 上で Slash コマンドが利用できるようになります。
   - コマンド定義を更新した場合は再度 `npm run register-commands` をローカルか Railway のワンショット実行で呼び出してください。

## 注意事項

### Sora 2
- Sora API は 18 歳未満向け安全性ガイドライン・著作権・肖像権の制約があります。違反しているとジョブが失敗します。
- 動画生成時間は数分に渡ることがあります。タイムアウトを超えた場合はジョブ ID を元に管理者が状況を確認してください。
- Discord の添付制限（8MB〜25MB）により直接動画を返せないケースがあります。長尺や高解像度が必要な場合は外部ストレージを用意する運用を検討してください。
- Webhook で完了通知を受け取りたい場合は API 仕様に従って追加実装してください。本プロジェクトではポーリング方式にしています。

### GPT-5
- GPT-5 は推論モデルのため、通常のGPTモデルより考慮時間が長くなる場合があります。
- `reasoning` パラメータを調整することで、速度と精度のバランスを取ることができます。
- Discord のメッセージ文字数制限（2000文字）を超える場合、自動的に複数のメッセージに分割されます。
- Discordのインテント設定で `Message Content Intent` を有効にする必要があります（リプライ機能のため）。

## 開発支援

- 型チェック: `npm run typecheck`
- ログレベルは環境変数 `LOG_LEVEL` で制御できます。開発時は `debug` にすると詳細ログが得られます。
