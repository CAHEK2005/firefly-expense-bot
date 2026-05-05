import { z } from "zod";

export type AppConfig = {
  telegramBotToken: string;
  telegramAllowedChatId: string;
  telegramAllowedThreadId: string | null;
  fireflyBaseUrl: string;
  fireflyAccessToken: string;
  fireflySourceAccountId: string;
  fireflyDefaultCurrency: string;
  botConfigPath: string;
  botDbPath: string;
  logLevel: string;
  enableDebugCommand: boolean;
};

const optionalEnvString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional()
);

const booleanEnv = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value;
  }

  return ["1", "true", "yes", "on"].includes(value.toLocaleLowerCase("en-US"));
}, z.boolean().default(false));

const envSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().trim().min(1),
  TELEGRAM_ALLOWED_CHAT_ID: z.string().trim().min(1),
  TELEGRAM_ALLOWED_THREAD_ID: optionalEnvString,
  FIREFLY_BASE_URL: z.string().trim().url(),
  FIREFLY_ACCESS_TOKEN: z.string().trim().min(1),
  FIREFLY_SOURCE_ACCOUNT_ID: z.string().trim().min(1),
  FIREFLY_DEFAULT_CURRENCY: z.string().trim().min(3).default("RUB"),
  BOT_CONFIG_PATH: z.string().trim().min(1).default("/data/bot-config.json"),
  BOT_DB_PATH: z.string().trim().min(1).default("/data/bot.sqlite"),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"]).default("info"),
  ENABLE_DEBUG_COMMAND: booleanEnv
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");

    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return {
    telegramBotToken: parsed.data.TELEGRAM_BOT_TOKEN,
    telegramAllowedChatId: parsed.data.TELEGRAM_ALLOWED_CHAT_ID,
    telegramAllowedThreadId: parsed.data.TELEGRAM_ALLOWED_THREAD_ID ?? null,
    fireflyBaseUrl: parsed.data.FIREFLY_BASE_URL,
    fireflyAccessToken: parsed.data.FIREFLY_ACCESS_TOKEN,
    fireflySourceAccountId: parsed.data.FIREFLY_SOURCE_ACCOUNT_ID,
    fireflyDefaultCurrency: parsed.data.FIREFLY_DEFAULT_CURRENCY,
    botConfigPath: parsed.data.BOT_CONFIG_PATH,
    botDbPath: parsed.data.BOT_DB_PATH,
    logLevel: parsed.data.LOG_LEVEL,
    enableDebugCommand: parsed.data.ENABLE_DEBUG_COMMAND
  };
}
