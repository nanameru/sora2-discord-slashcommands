import { config as loadEnv } from "dotenv";

loadEnv();

const requiredEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Environment variable ${key} is required but was not provided.`);
  }
  return value;
};

const optionalNumber = (key: string, fallback: number): number => {
  const value = process.env[key];
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a number, received "${value}".`);
  }

  return parsed;
};

export const appConfig = {
  discordToken: requiredEnv("DISCORD_TOKEN"),
  discordAppId: requiredEnv("DISCORD_APP_ID"),
  soraApiKey: requiredEnv("SORA_API_KEY"),
  // GPT-5もSoraと同じAPI Keyを使用
  openaiApiKey: requiredEnv("SORA_API_KEY"),
  discordGuildId: process.env.DISCORD_GUILD_ID ?? null,
  defaultVideoSeconds: optionalNumber("SORA_DEFAULT_SECONDS", 8),
  defaultVideoSize: process.env.SORA_DEFAULT_SIZE ?? "1280x720",
  pollIntervalMs: optionalNumber("SORA_POLL_INTERVAL_MS", 10_000),
  pollTimeoutMs: optionalNumber("SORA_POLL_TIMEOUT_MS", 10 * 60 * 1000),
  attachmentSizeLimitMb: optionalNumber("DISCORD_ATTACHMENT_SIZE_MB", 25),
};

export type AppConfig = typeof appConfig;
