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
      { name: "1280x720 (HD 横 - YouTube)", value: "1280x720" },
      { name: "1920x1080 (Full HD 横 - YouTube/X)", value: "1920x1080" },
      { name: "1024x576 (横 - X/Facebook)", value: "1024x576" },
      { name: "768x512 (横 - 汎用)", value: "768x512" },
      { name: "720x1280 (HD 縦 - Instagram/TikTok)", value: "720x1280" },
      { name: "1080x1920 (Full HD 縦 - Instagram/TikTok/X)", value: "1080x1920" },
      { name: "576x1024 (縦 - TikTok/Instagram)", value: "576x1024" },
      { name: "512x768 (縦 - 汎用)", value: "512x768" },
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
