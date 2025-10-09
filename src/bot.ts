import { Client, GatewayIntentBits, InteractionType } from "discord.js";
import { appConfig } from "./config.js";
import { logger } from "./logger.js";
import { handleVideoCommand } from "./discord/videoCommandHandler.js";

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once("clientReady", () => {
  logger.info({ tag: client.user?.tag }, "Discord bot logged in");
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.type !== InteractionType.ApplicationCommand || !interaction.isChatInputCommand()) {
    return;
  }

  try {
    await handleVideoCommand(interaction);
  } catch (error) {
    logger.error({ err: error }, "Unhandled error while processing command");
    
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
  }
});

client.login(appConfig.discordToken).catch((error) => {
  logger.error({ err: error }, "Failed to login to Discord");
  process.exit(1);
});
