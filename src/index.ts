import { loadBotConfig } from "./botConfig.js";
import { createBot } from "./bot/createBot.js";
import { loadConfig } from "./config.js";
import { openDatabase } from "./db/db.js";
import { runMigrations } from "./db/migrations.js";
import { ProcessedMessagesRepo } from "./db/processedMessagesRepo.js";
import { FireflyClient } from "./firefly/fireflyClient.js";
import { createLogger } from "./logger.js";

const config = loadConfig();
const logger = createLogger(config.logLevel);
const botConfig = loadBotConfig(config.botConfigPath);
const db = openDatabase(config.botDbPath);

runMigrations(db);

const repo = new ProcessedMessagesRepo(db);
const fireflyClient = new FireflyClient(config.fireflyBaseUrl, config.fireflyAccessToken);
const bot = createBot(config, {
  categoryMap: botConfig.categories,
  spenders: botConfig.spenders,
  repo,
  fireflyClient,
  logger
});

process.once("SIGINT", () => bot.stop());
process.once("SIGTERM", () => bot.stop());

logger.info("bot_started");

await bot.start({
  onStart: (botInfo) => {
    logger.info({ username: botInfo.username }, "bot_polling_started");
  }
});
