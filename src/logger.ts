import pino from "pino";

export function createLogger(level: string) {
  return pino({
    level,
    redact: {
      paths: ["telegramBotToken", "fireflyAccessToken", "*.token", "*.accessToken"],
      remove: true
    }
  });
}
