import { ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { appConfig } from "../config.js";
import { logger } from "../logger.js";
import { soraClient } from "../soraClient.js";
import type { SoraVideo } from "../soraClient.js";

const MODEL_BY_COMMAND: Record<string, string> = {
  sora2: "sora-2",
  sora2pro: "sora-2-pro",
};

const formatStatusEmbed = (video: SoraVideo, prompt: string, model: string) => {
  const progress = video.progress ?? 0;
  const statusText =
    video.status === "queued"
      ? "キュー待ち"
      : video.status === "in_progress"
        ? "生成中"
        : video.status === "completed"
          ? "完了"
          : video.status === "failed"
            ? "失敗"
            : video.status;

  return new EmbedBuilder()
    .setTitle("Sora 動画生成")
    .setDescription("プロンプトから動画を生成しています。")
    .addFields(
      { name: "モデル", value: model, inline: true },
      { name: "ステータス", value: statusText, inline: true },
      { name: "進捗", value: `${progress.toFixed(1)}%`, inline: true },
      { name: "ジョブID", value: video.id },
      { name: "プロンプト", value: prompt }
    )
    .setColor(video.status === "failed" ? 0xff4136 : video.status === "completed" ? 0x2ecc40 : 0x3498db)
    .setFooter({ text: "Sora 2 Discord Bot" })
    .setTimestamp();
};

const renderTimeoutMessage = (video: SoraVideo) =>
  [
    "⚠️ タイムアウトしました。",
    "生成ジョブは継続している可能性があります。時間を置いて再度 `/sora2 status` のような補助コマンドを作るか、管理者に確認してください。",
    `ジョブID: \`${video.id}\``,
    `最新ステータス: \`${video.status}\``,
  ].join("\n");

export const handleVideoCommand = async (interaction: ChatInputCommandInteraction) => {
  // できるだけ早くdeferReplyを呼んで3秒タイムアウトを回避
  const ephemeral = interaction.options.getBoolean("private") ?? false;
  
  // インタラクションが既に応答済みかチェック
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: ephemeral ? 64 : undefined });
  }

  const model = MODEL_BY_COMMAND[interaction.commandName];
  if (!model) {
    await interaction.editReply({
      content: "未知のコマンドです。",
    });
    return;
  }

  const prompt = interaction.options.getString("prompt", true).trim();
  const seconds =
    interaction.options.getInteger("seconds") ?? appConfig.defaultVideoSeconds;
  const size = interaction.options.getString("size") ?? appConfig.defaultVideoSize;

  if (prompt.length < 3) {
    await interaction.editReply({
      content: "プロンプトは3文字以上で入力してください。",
    });
    return;
  }

  let video: SoraVideo;
  try {
    video = await soraClient.createVideo({
      prompt,
      model,
      seconds,
      size,
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to create Sora video job");
    await interaction.editReply({
      content: "Sora APIへのリクエストに失敗しました。プロンプト内容や再試行のタイミングを変えてみてください。",
    });
    return;
  }

  await interaction.editReply({
    embeds: [formatStatusEmbed(video, prompt, model)],
    content: "動画生成ジョブを開始しました。",
  });

  let attempts = 0;
  let lastProgress = video.progress ?? 0;
  let lastStatus = video.status;

  const pollResult = await soraClient.pollUntilTerminalState(video.id, {
    pollIntervalMs: appConfig.pollIntervalMs,
    timeoutMs: appConfig.pollTimeoutMs,
    onProgress: async (latest) => {
      attempts += 1;
      const progress = latest.progress ?? 0;

      if (latest.status !== lastStatus || Math.abs(progress - lastProgress) >= 5 || attempts % 3 === 0) {
        lastStatus = latest.status;
        lastProgress = progress;
        await interaction.editReply({
          embeds: [formatStatusEmbed(latest, prompt, model)],
          content: latest.status === "completed" ? "動画生成が完了しました！" : "動画生成を継続しています…",
        });
      }
    },
  });

  if (pollResult.status === "failed") {
    const description =
      pollResult.errorMessage ??
      "Sora で動画生成に失敗しました。プロンプトやパラメータを調整して再度お試しください。";

    await interaction.editReply({
      content: description,
      embeds: [],
    });
    return;
  }

  if (pollResult.status !== "completed") {
    await interaction.editReply({
      content: renderTimeoutMessage(pollResult.video),
      embeds: [],
    });
    return;
  }

  try {
    const { buffer } = await soraClient.downloadVideoContent(pollResult.video.id);
    const sizeMb = buffer.byteLength / (1024 * 1024);

    if (sizeMb > appConfig.attachmentSizeLimitMb) {
      await interaction.editReply({
        content: [
          "動画生成は完了しましたが、Discordの添付ファイル制限を超える可能性があるため直接送信できません。",
          `サイズ: ${sizeMb.toFixed(2)} MB / 設定上限: ${appConfig.attachmentSizeLimitMb} MB`,
          "別のストレージに格納する仕組みを用意するか、秒数や解像度を下げて再度お試しください。",
          `ジョブID: \`${pollResult.video.id}\``,
        ].join("\n"),
        embeds: [],
      });
      return;
    }

    await interaction.editReply({
      content: "動画生成が完了しました！",
      embeds: [
        formatStatusEmbed(
          { ...pollResult.video, status: "completed", progress: 100 },
          prompt,
          model
        ),
      ],
      files: [
        {
          name: `sora-${pollResult.video.id}.mp4`,
          attachment: buffer,
        },
      ],
    });
  } catch (error) {
    logger.error({ err: error, videoId: pollResult.video.id }, "Failed to download or send Sora video");
    await interaction.editReply({
      content: "動画生成は完了しましたが、ダウンロードまたはDiscordへの送信中にエラーが発生しました。",
      embeds: [],
    });
  }
};
