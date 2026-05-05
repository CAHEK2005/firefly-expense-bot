import { describe, expect, test } from "vitest";
import { loadConfig } from "../src/config.js";

const requiredEnv = {
  TELEGRAM_BOT_TOKEN: "telegram-token",
  TELEGRAM_ALLOWED_CHAT_ID: "-1001",
  FIREFLY_BASE_URL: "https://firefly.example",
  FIREFLY_ACCESS_TOKEN: "firefly-token",
  FIREFLY_SOURCE_ACCOUNT_ID: "1"
};

describe("loadConfig", () => {
  test("loads required env and applies defaults", () => {
    expect(loadConfig(requiredEnv)).toEqual({
      telegramBotToken: "telegram-token",
      telegramAllowedChatId: "-1001",
      telegramAllowedThreadId: null,
      fireflyBaseUrl: "https://firefly.example",
      fireflyAccessToken: "firefly-token",
      fireflySourceAccountId: "1",
      fireflyDefaultCurrency: "RUB",
      botConfigPath: "/data/bot-config.json",
      botDbPath: "/data/bot.sqlite",
      logLevel: "info",
      enableDebugCommand: false
    });
  });

  test("loads optional thread id and debug flag", () => {
    expect(
      loadConfig({
        ...requiredEnv,
        TELEGRAM_ALLOWED_THREAD_ID: "42",
        ENABLE_DEBUG_COMMAND: "true",
        FIREFLY_DEFAULT_CURRENCY: "EUR",
        BOT_CONFIG_PATH: "./data/custom-config.json",
        BOT_DB_PATH: "./data/test.sqlite",
        LOG_LEVEL: "debug"
      })
    ).toMatchObject({
      telegramAllowedThreadId: "42",
      enableDebugCommand: true,
      fireflyDefaultCurrency: "EUR",
      botConfigPath: "./data/custom-config.json",
      botDbPath: "./data/test.sqlite",
      logLevel: "debug"
    });
  });

  test("throws a readable error when required env is missing", () => {
    expect(() => loadConfig({})).toThrow(/Invalid environment configuration/);
  });
});
