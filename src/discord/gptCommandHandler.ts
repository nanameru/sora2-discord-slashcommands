import { ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { logger } from "../logger.js";
import { openaiClient, extractOutputText } from "../openaiClient.js";
import type { ReasoningEffort, TextVerbosity } from "../openaiClient.js";

const MODEL_BY_COMMAND: Record<string, string> = {
  gpt5: "gpt-5",
  gpt5mini: "gpt-5-mini",
  gpt5nano: "gpt-5-nano",
};

const formatResponseEmbed = (
  result: {
    model: string;
    usage?: {
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
      output_tokens_details?: {
        reasoning_tokens?: number;
      };
    };
  },
  prompt: string,
  reasoning?: string,
  verbosity?: string
) => {
  const embed = new EmbedBuilder()
    .setTitle("GPT-5 レスポンス")
    .setDescription("質問への回答を生成しました。")
    .addFields(
      { name: "モデル", value: result.model, inline: true },
      { name: "推論レベル", value: reasoning ?? "medium", inline: true },
      { name: "詳細度", value: verbosity ?? "medium", inline: true },
      { name: "プロンプト", value: prompt.length > 100 ? prompt.substring(0, 100) + "..." : prompt }
    )
    .setColor(0x2ecc40)
    .setFooter({ text: "GPT-5 Discord Bot" })
    .setTimestamp();

  if (result.usage) {
    const usageText = [
      `入力: ${result.usage.input_tokens}`,
      `出力: ${result.usage.output_tokens}`,
      result.usage.output_tokens_details?.reasoning_tokens 
        ? `推論: ${result.usage.output_tokens_details.reasoning_tokens}` 
        : null,
      `合計: ${result.usage.total_tokens}`,
    ]
      .filter(Boolean)
      .join(" | ");

    embed.addFields({ name: "トークン使用量", value: usageText });
  }

  return embed;
};

/**
 * Discordのリプライ元メッセージを取得してその内容を返す
 * コマンドの直前のメッセージ履歴も取得
 */
const fetchReferencedMessage = async (
  interaction: ChatInputCommandInteraction
): Promise<string | null> => {
  try {
    // インタラクションのチャンネルから直前のメッセージを取得
    if (!interaction.channel) {
      return null;
    }

    const messages = await interaction.channel.messages.fetch({ limit: 5 });
    const messageArray = Array.from(messages.values()).sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    
    // 最新のメッセージ（コマンド以外）を取得
    const latestMessage = messageArray.find(msg => !msg.interaction && msg.author.id !== interaction.client.user?.id);
    
    if (latestMessage && latestMessage.content) {
      logger.info({ messageId: latestMessage.id, content: latestMessage.content }, "Found recent message for context");
      return latestMessage.content;
    }

    return null;
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch referenced message");
    return null;
  }
};

/**
 * GPT-5コマンドを処理する
 */
export const handleGPTCommand = async (interaction: ChatInputCommandInteraction) => {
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

  let prompt = interaction.options.getString("prompt", true).trim();
  const reasoning = interaction.options.getString("reasoning") as ReasoningEffort | null;
  const verbosity = interaction.options.getString("verbosity") as TextVerbosity | null;

  // リプライ機能: 参照されたメッセージがあれば、その内容をコンテキストとして追加
  const referencedContent = await fetchReferencedMessage(interaction);
  if (referencedContent) {
    prompt = `以下のメッセージを参照して質問に答えてください。

参照メッセージ:
"""
${referencedContent}
"""

質問: ${prompt}`;
    
    logger.info({ referencedContent, originalPrompt: prompt }, "Referenced message found");
  }

  if (prompt.length < 3) {
    await interaction.editReply({
      content: "プロンプトは3文字以上で入力してください。",
    });
    return;
  }

  try {
    // GPT-5 Responses API を呼び出し
    const result = await openaiClient.createResponse({
      model,
      input: prompt,
      reasoning: reasoning ? { effort: reasoning } : undefined,
      text: verbosity ? { verbosity } : undefined,
      max_output_tokens: 4000, // Discord の文字数制限を考慮
    });

    // レスポンスの検証とテキスト抽出
    logger.info({ fullResult: result }, "Full API response received");

    const outputText = extractOutputText(result);

    if (!outputText) {
      logger.error(
        { 
          result, 
          hasResult: !!result,
          outputStructure: result?.output 
        }, 
        "Could not extract output text from API response"
      );
      await interaction.editReply({
        content: "APIレスポンスからテキストを抽出できませんでした。APIの仕様が変更された可能性があります。",
      });
      return;
    }

    logger.info(
      {
        model: result.model,
        usage: result.usage,
        outputLength: outputText.length,
      },
      "GPT-5 response generated"
    );

    // 出力が長すぎる場合は分割して送信
    const maxLength = 2000; // Discordの1メッセージあたりの文字数制限

    if (outputText.length <= maxLength) {
      await interaction.editReply({
        embeds: [formatResponseEmbed(result, prompt, reasoning ?? undefined, verbosity ?? undefined)],
        content: outputText,
      });
    } else {
      // 長いレスポンスを分割
      const chunks: string[] = [];
      for (let i = 0; i < outputText.length; i += maxLength) {
        chunks.push(outputText.substring(i, i + maxLength));
      }

      // 最初のチャンクはembedと一緒に送信
      await interaction.editReply({
        embeds: [formatResponseEmbed(result, prompt, reasoning ?? undefined, verbosity ?? undefined)],
        content: chunks[0],
      });

      // 残りのチャンクはフォローアップメッセージとして送信
      for (let i = 1; i < chunks.length; i++) {
        await interaction.followUp({
          content: chunks[i],
          flags: ephemeral ? 64 : undefined,
        });
      }
    }
  } catch (error) {
    logger.error({ err: error }, "Failed to generate GPT-5 response");

    // インタラクションがまだ有効かチェック
    try {
      await interaction.editReply({
        content:
          "GPT-5 APIへのリクエストに失敗しました。プロンプト内容を確認するか、少し待ってから再度お試しください。",
      });
    } catch (replyError) {
      logger.error({ err: replyError }, "Failed to send error message - interaction may be expired");
    }
  }
};
