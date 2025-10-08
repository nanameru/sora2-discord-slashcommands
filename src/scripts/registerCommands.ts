import { config as loadEnv } from "dotenv";
import { REST, Routes } from "discord.js";
import { commandBodies } from "../discord/commands.js";

loadEnv();

const token = process.env.DISCORD_TOKEN!;
const appId = process.env.DISCORD_APP_ID!;
const guildId = process.env.DISCORD_GUILD_ID || undefined;

if (!token || !appId) {
  throw new Error("DISCORD_TOKEN と DISCORD_APP_ID は必須です (.env を確認)");
}

const rest = new REST({ version: "10" }).setToken(token);

async function preflight() {
  // 1) トークン → アプリIDの整合性を検証
  const app = (await rest.get(Routes.oauth2CurrentApplication())) as {
    id: string;
    name: string;
  };
  console.log(`📱 Token belongs to app: ${app.id} (${app.name})`);
  
  if (app.id !== appId) {
    throw new Error(
      `Token belongs to app ${app.id} (${app.name}), but DISCORD_APP_ID=${appId}.\n` +
        "→ トークンとアプリIDの取り違いを修正してください。"
    );
  }

  // 2) BotユーザーIDを取得し、ギルドに居るか確認（ギルド登録時のみ）
  if (guildId) {
    const me = (await rest.get(Routes.user("@me"))) as {
      id: string;
      username: string;
    };
    console.log(`🤖 Bot user: ${me.id} (${me.username})`);
    
    try {
      await rest.get(Routes.guildMember(guildId, me.id));
      console.log(`✅ Bot is in guild ${guildId}`);
    } catch {
      throw new Error(
        `Bot user (${me.id}) is not in guild ${guildId}.\n` +
          "→ そのサーバーに「bot + applications.commands」付きで再招待してください。\n" +
          `招待URL: https://discord.com/oauth2/authorize?client_id=${appId}&scope=bot%20applications.commands&permissions=0`
      );
    }
  }
}

async function main() {
  console.log("🔍 Preflight: token/app/guild consistency check...");
  await preflight();
  console.log("✅ Preflight OK\n");

  const route = guildId
    ? Routes.applicationGuildCommands(appId, guildId)
    : Routes.applicationCommands(appId);

  console.log(
    `🚀 Registering ${commandBodies.length} command(s) ` +
      (guildId
        ? `to guild ${guildId}`
        : "globally (this can take up to ~1h to propagate)")
  );

  // Bulk overwrite（既存の同スコープコマンドを置き換え）
  const res = await rest.put(route, { body: commandBodies });
  const count = Array.isArray(res) ? res.length : 0;

  console.log(
    `✅ Registered ${count} command(s) ${guildId ? "(guild)" : "(global)"}`
  );
}

main().catch((err) => {
  console.error("❌ Failed to register commands");
  console.error(err);
  process.exit(1);
});
