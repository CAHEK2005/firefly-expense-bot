import { describe, expect, test } from "vitest";
import { buildWithdrawalInput } from "../src/firefly/createWithdrawal.js";
import type { AppConfig } from "../src/config.js";

const config: AppConfig = {
  telegramBotToken: "token",
  telegramAllowedChatId: "-1001",
  telegramAllowedThreadId: "42",
  fireflyBaseUrl: "https://firefly.example",
  fireflyAccessToken: "secret",
  fireflySourceAccountId: "1",
  fireflyDefaultCurrency: "RUB",
  botConfigPath: "/data/bot-config.json",
  botDbPath: ":memory:",
  logLevel: "info",
  enableDebugCommand: false
};

describe("buildWithdrawalInput", () => {
  test("adds spender tag and metadata notes", () => {
    expect(
      buildWithdrawalInput({
        config,
        scope: {
          chatId: "-1001",
          messageThreadId: "42",
          messageId: "10",
          telegramUserId: "777"
        },
        expense: {
          tag: "#food",
          amount: "1250.00",
          note: "lunch"
        },
        category: {
          fireflyCategoryId: "12",
          displayName: "Food"
        },
        spenderAlias: "ivan",
        rawText: "#food 1250 lunch",
        date: "2026-05-05"
      })
    ).toMatchObject({
      tags: ["spender:ivan"],
      notes: "telegram:chat_id=-1001,message_id=10,thread_id=42,user_id=777,spender_alias=ivan\n#food 1250 lunch"
    });
  });
});
