import {
  SlashCommandBuilder,
  SlashCommandStringOption,
  SlashCommandIntegerOption,
  SlashCommandBooleanOption,
} from "discord.js";

// GPT-5コマンド用のオプション定義
const gptPromptOption = (option: SlashCommandStringOption) =>
  option
    .setName("prompt")
    .setDescription("GPT-5に質問する内容を入力します")
    .setRequired(true)
    .setMaxLength(2000);

const reasoningEffortOption = (option: SlashCommandStringOption) =>
  option
    .setName("reasoning")
    .setDescription("推論の深さを選択します（デフォルト: medium）")
    .setRequired(false)
    .addChoices(
      { name: "minimal（最小・最速）", value: "minimal" },
      { name: "low（低）", value: "low" },
      { name: "medium（中・推奨）", value: "medium" },
      { name: "high（高・複雑なタスク向け）", value: "high" },
    );

const verbosityOption = (option: SlashCommandStringOption) =>
  option
    .setName("verbosity")
    .setDescription("出力の詳細度を選択します（デフォルト: medium）")
    .setRequired(false)
    .addChoices(
      { name: "low（簡潔）", value: "low" },
      { name: "medium（標準）", value: "medium" },
      { name: "high（詳細）", value: "high" },
    );

const promptOption = (option: SlashCommandStringOption) =>
  option
    .setName("prompt")
    .setDescription("生成したい動画の内容を日本語または英語で入力します")
    .setRequired(true)
    .setMaxLength(1000);

const secondsOption = (option: SlashCommandIntegerOption) =>
  option
    .setName("seconds")
    .setDescription("動画の長さ（秒）")
    .setRequired(false)
    .addChoices(
      { name: "4秒（短め）", value: 4 },
      { name: "8秒（推奨・デフォルト）", value: 8 },
      { name: "12秒（長め）", value: 12 },
    );

const sizeOption = (option: SlashCommandStringOption) =>
  option
    .setName("size")
    .setDescription("動画の解像度（幅x高さ）")
    .setRequired(false)
    .addChoices(
      { name: "1280x720 (横 - YouTube/X/Facebook)", value: "1280x720" },
      { name: "720x1280 (縦 - Instagram/TikTok/YouTube Shorts)", value: "720x1280" },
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

// GPT-5コマンド群
export const gpt5Command = new SlashCommandBuilder()
  .setName("gpt5")
  .setDescription("GPT-5 で質問に回答します（最も高性能）")
  .addStringOption(gptPromptOption)
  .addStringOption(reasoningEffortOption)
  .addStringOption(verbosityOption)
  .addBooleanOption(privateOption);

export const gpt5MiniCommand = new SlashCommandBuilder()
  .setName("gpt5mini")
  .setDescription("GPT-5-mini でコスト最適化された回答を生成します")
  .addStringOption(gptPromptOption)
  .addStringOption(reasoningEffortOption)
  .addStringOption(verbosityOption)
  .addBooleanOption(privateOption);

export const gpt5NanoCommand = new SlashCommandBuilder()
  .setName("gpt5nano")
  .setDescription("GPT-5-nano で高速な回答を生成します（シンプルなタスク向け）")
  .addStringOption(gptPromptOption)
  .addStringOption(reasoningEffortOption)
  .addStringOption(verbosityOption)
  .addBooleanOption(privateOption);

export const commandList = [sora2Command, gpt5Command, gpt5MiniCommand, gpt5NanoCommand] as const;

// Bulk overwrite用のJSON配列
export const commandBodies = commandList.map((cmd) => cmd.toJSON());
