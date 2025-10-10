import { Client, GatewayIntentBits, InteractionType } from "discord.js";
import { appConfig } from "./config.js";
import { logger } from "./logger.js";
import { handleVideoCommand } from "./discord/videoCommandHandler.js";
import { handleGPTCommand } from "./discord/gptCommandHandler.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once("clientReady", () => {
  logger.info({ tag: client.user?.tag }, "Discord bot logged in");
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.type !== InteractionType.ApplicationCommand || !interaction.isChatInputCommand()) {
    return;
  }

  try {
    // コマンド名に基づいてハンドラーを選択
    const commandName = interaction.commandName;
    
    if (commandName === "sora2" || commandName === "sora2pro") {
      await handleVideoCommand(interaction);
    } else if (commandName === "gpt5" || commandName === "gpt5mini" || commandName === "gpt5nano") {
      await handleGPTCommand(interaction);
    } else {
      logger.warn({ commandName }, "Unknown command received");
      await interaction.reply({
        content: "未知のコマンドです。",
        flags: 64,
      });
    }
  } catch (error) {
    logger.error({ err: error }, "Unhandled error while processing command");
    
    // エラー応答を試みるが、失敗しても無視する
    Promise.resolve().then(async () => {
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply({
            content: "内部エラーが発生しました。少し待ってから再度コマンドを実行してください。",
          });
        } else {
          await interaction.reply({
            content: "内部エラーが発生しました。少し待ってから再度コマンドを実行してください。",
            flags: 64,
          });
        }
      } catch (replyError) {
        // インタラクションのトークンが期限切れの場合はログのみ出力
        logger.error({ err: replyError }, "Failed to send error response to user");
      }
    }).catch((err) => {
      logger.error({ err }, "Failed to handle error response");
    });
  }
});

// グローバルエラーハンドラー
process.on("unhandledRejection", (reason, promise) => {
  logger.error({ reason, promise }, "Unhandled Promise Rejection");
});

process.on("uncaughtException", (error) => {
  logger.error({ err: error }, "Uncaught Exception");
  // プロセスを終了させない（Railwayが再起動してくれる）
});

client.login(appConfig.discordToken).catch((error) => {
  logger.error({ err: error }, "Failed to login to Discord");
  process.exit(1);
});
