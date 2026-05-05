import { describe, expect, test } from "vitest";
import { evaluateMessageScope, handleExpenseText } from "../src/bot/handlers.js";
import type { AppConfig } from "../src/config.js";
import { openDatabase } from "../src/db/db.js";
import { runMigrations } from "../src/db/migrations.js";
import { ProcessedMessagesRepo } from "../src/db/processedMessagesRepo.js";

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

describe("evaluateMessageScope", () => {
  test("rejects messages from another chat", () => {
    expect(
      evaluateMessageScope(
        {
          chat: { id: -2002 },
          message_id: 10,
          message_thread_id: 42,
          text: "#еда 1250"
        },
        config
      )
    ).toEqual({
      ok: false,
      reason: "wrong_chat"
    });
  });

  test("rejects messages from another thread", () => {
    expect(
      evaluateMessageScope(
        {
          chat: { id: -1001 },
          message_id: 10,
          message_thread_id: 99,
          text: "#еда 1250"
        },
        config
      )
    ).toEqual({
      ok: false,
      reason: "wrong_thread"
    });
  });

  test("rejects messages without hashtags", () => {
    expect(
      evaluateMessageScope(
        {
          chat: { id: -1001 },
          message_id: 10,
          message_thread_id: 42,
          text: "1250 обед"
        },
        config
      )
    ).toEqual({
      ok: false,
      reason: "no_hashtag"
    });
  });

  test("accepts allowed chat and thread with hashtag", () => {
    expect(
      evaluateMessageScope(
        {
          chat: { id: -1001 },
          message_id: 10,
          message_thread_id: 42,
          from: { id: 777 },
          text: "#еда 1250"
        },
        config
      )
    ).toEqual({
      ok: true,
      scope: {
        chatId: "-1001",
        messageThreadId: "42",
        messageId: "10",
        telegramUserId: "777"
      }
    });
  });
});

describe("handleExpenseText spender behavior", () => {
  test("uses configured spender alias for Firefly tags and success reply", async () => {
    const db = openDatabase(":memory:");
    runMigrations(db);
    const repo = new ProcessedMessagesRepo(db);
    const calls: unknown[] = [];
    const replies: string[] = [];

    await handleExpenseText(
      {
        message: {
          chat: { id: -1001 },
          message_id: 10,
          message_thread_id: 42,
          from: { id: 777 },
          text: "#food 1250 lunch",
          date: 1777939200
        },
        reply: async (text: string) => {
          replies.push(text);
          return {} as never;
        }
      } as never,
      {
        config,
        categoryMap: {
          "#food": { fireflyCategoryId: "12", displayName: "Food" }
        },
        spenders: {
          "777": { alias: "ivan" }
        },
        repo,
        fireflyClient: {
          createWithdrawal: async (input: unknown) => {
            calls.push(input);
            return { id: "tx-123" };
          }
        } as never,
        logger: silentLogger
      }
    );

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      tags: ["spender:ivan"],
      notes: "telegram:chat_id=-1001,message_id=10,thread_id=42,user_id=777,spender_alias=ivan\n#food 1250 lunch"
    });
    expect(replies).toEqual(["✅ Записал: #food — 1 250 ₽ — lunch — ivan"]);
    expect(repo.findByTelegramMessage("-1001", "10")).toMatchObject({
      spenderAlias: "ivan"
    });
    db.close();
  });

  test("falls back to telegram id when sender is not configured", async () => {
    const db = openDatabase(":memory:");
    runMigrations(db);
    const calls: unknown[] = [];

    await handleExpenseText(
      {
        message: {
          chat: { id: -1001 },
          message_id: 11,
          message_thread_id: 42,
          from: { id: 888 },
          text: "#food 50 snack"
        },
        reply: async () => ({} as never)
      } as never,
      {
        config,
        categoryMap: {
          "#food": { fireflyCategoryId: "12", displayName: "Food" }
        },
        spenders: {},
        repo: new ProcessedMessagesRepo(db),
        fireflyClient: {
          createWithdrawal: async (input: unknown) => {
            calls.push(input);
            return { id: "tx-124" };
          }
        } as never,
        logger: silentLogger
      }
    );

    expect(calls[0]).toMatchObject({
      tags: ["spender:telegram-888"]
    });
    db.close();
  });

  test("rejects expense messages without Telegram sender id", async () => {
    const db = openDatabase(":memory:");
    runMigrations(db);
    const replies: string[] = [];
    const calls: unknown[] = [];

    await handleExpenseText(
      {
        message: {
          chat: { id: -1001 },
          message_id: 12,
          message_thread_id: 42,
          text: "#food 50 snack"
        },
        reply: async (text: string) => {
          replies.push(text);
          return {} as never;
        }
      } as never,
      {
        config,
        categoryMap: {
          "#food": { fireflyCategoryId: "12", displayName: "Food" }
        },
        spenders: {},
        repo: new ProcessedMessagesRepo(db),
        fireflyClient: {
          createWithdrawal: async (input: unknown) => {
            calls.push(input);
            return { id: "tx-125" };
          }
        } as never,
        logger: silentLogger
      }
    );

    expect(calls).toHaveLength(0);
    expect(replies).toEqual(["⚠️ Не смог определить Telegram ID автора сообщения."]);
    db.close();
  });
});

const silentLogger = {
  info: () => undefined,
  debug: () => undefined,
  error: () => undefined
} as never;
