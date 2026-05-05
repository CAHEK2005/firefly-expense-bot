import type { SpenderMap } from "../botConfig.js";

export function buildSpendersText(spenders: SpenderMap): string {
  const lines = Object.entries(spenders).map(([telegramUserId, spender]) => `${telegramUserId} → ${spender.alias}`);

  return [
    "Configured spenders:",
    "",
    ...(lines.length > 0 ? lines : ["No configured spenders."]),
    "",
    "Unknown Telegram IDs use fallback: spender:telegram-<id>"
  ].join("\n");
}
