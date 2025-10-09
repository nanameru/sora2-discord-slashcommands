import {
  SlashCommandBuilder,
  SlashCommandStringOption,
  SlashCommandIntegerOption,
  SlashCommandBooleanOption,
} from "discord.js";

const promptOption = (option: SlashCommandStringOption) =>
  option
    .setName("prompt")
    .setDescription("生成したい動画の内容を日本語または英語で入力します")
    .setRequired(true)
    .setMaxLength(1000);

const secondsOption = (option: SlashCommandIntegerOption) =>
  option
    .setName("seconds")
    .setDescription("動画の長さ（秒）。未指定の場合はデフォルト値を使用します")
    .setRequired(false)
    .setMinValue(1)
    .setMaxValue(60);

const sizeOption = (option: SlashCommandStringOption) =>
  option
    .setName("size")
    .setDescription("動画の解像度（幅x高さ）。例: 1280x720")
    .setRequired(false)
    .addChoices(
      { name: "1280x720 (横 - YouTube/X/汎用)", value: "1280x720" },
      { name: "1792x1024 (横 - ワイド/シネマティック)", value: "1792x1024" },
      { name: "720x1280 (縦 - Instagram/TikTok/YouTube Shorts)", value: "720x1280" },
      { name: "1024x1792 (縦 - Instagram/TikTok 高品質)", value: "1024x1792" },
    );

const privateOption = (option: SlashCommandBooleanOption) =>
  option
    .setName("private")
    .setDescription("true にすると結果を自分だけが見える（ephemeral）メッセージで返信します")
    .setRequired(false);

export const sora2Command = new SlashCommandBuilder()
  .setName("sora2")
  .setDescription("Sora 2 で素早く動画を生成します")
  .addStringOption(promptOption)
  .addIntegerOption(secondsOption)
  .addStringOption(sizeOption)
  .addBooleanOption(privateOption);

// export const sora2ProCommand = new SlashCommandBuilder()
//   .setName("sora2pro")
//   .setDescription("Sora 2 Pro で高品質な動画を生成します")
//   .addStringOption(promptOption)
//   .addIntegerOption(secondsOption)
//   .addStringOption(sizeOption)
//   .addBooleanOption(privateOption);

export const commandList = [sora2Command] as const;

// Bulk overwrite用のJSON配列
export const commandBodies = commandList.map((cmd) => cmd.toJSON());
