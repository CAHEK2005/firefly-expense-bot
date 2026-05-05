import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type Database from "better-sqlite3";
import { openDatabase } from "../src/db/db.js";
import { runMigrations } from "../src/db/migrations.js";
import { DuplicateProcessedMessageError, ProcessedMessagesRepo } from "../src/db/processedMessagesRepo.js";

describe("ProcessedMessagesRepo", () => {
  let db: Database.Database;
  let repo: ProcessedMessagesRepo;

  beforeEach(() => {
    db = openDatabase(":memory:");
    runMigrations(db);
    repo = new ProcessedMessagesRepo(db);
  });

  afterEach(() => {
    db.close();
  });

  test("stores pending messages and finds them by Telegram message", () => {
    const row = repo.createPending({
      chatId: "-1001",
      messageThreadId: "42",
      messageId: "10",
      telegramUserId: "777",
      spenderAlias: "ivan",
      rawText: "#еда 1250 обед",
      parsedAmount: "1250.00",
      parsedTag: "#еда"
    });

    expect(row.status).toBe("pending");
    expect(repo.findByTelegramMessage("-1001", "10")).toMatchObject({
      id: row.id,
      chatId: "-1001",
      messageThreadId: "42",
      messageId: "10",
      telegramUserId: "777",
      spenderAlias: "ivan",
      rawText: "#еда 1250 обед",
      parsedAmount: "1250.00",
      parsedTag: "#еда"
    });
  });

  test("rejects duplicate chat/message pairs", () => {
    const input = {
      chatId: "-1001",
      messageThreadId: "42",
      messageId: "10",
      telegramUserId: "777",
      spenderAlias: "ivan",
      rawText: "#еда 1250 обед",
      parsedAmount: "1250.00",
      parsedTag: "#еда"
    };

    repo.createPending(input);

    expect(() => repo.createPending(input)).toThrow(DuplicateProcessedMessageError);
  });

  test("marks messages success, failed, and undone", () => {
    const row = repo.createPending({
      chatId: "-1001",
      messageThreadId: "42",
      messageId: "10",
      telegramUserId: "777",
      rawText: "#еда 1250 обед",
      parsedAmount: "1250.00",
      parsedTag: "#еда"
    });

    repo.markSuccess(row.id, "tx-123");
    expect(repo.findByTelegramMessage("-1001", "10")).toMatchObject({
      status: "success",
      fireflyTransactionId: "tx-123",
      errorMessage: null
    });

    repo.markFailed(row.id, "temporary failure");
    expect(repo.findByTelegramMessage("-1001", "10")).toMatchObject({
      status: "failed",
      fireflyTransactionId: "tx-123",
      errorMessage: "temporary failure"
    });

    repo.markUndone(row.id);
    expect(repo.findByTelegramMessage("-1001", "10")).toMatchObject({
      status: "undone"
    });
  });

  test("finds the latest successful transaction for the same user in the same thread", () => {
    const first = repo.createPending({
      chatId: "-1001",
      messageThreadId: "42",
      messageId: "10",
      telegramUserId: "777",
      rawText: "#еда 100 обед",
      parsedAmount: "100.00",
      parsedTag: "#еда"
    });
    repo.markSuccess(first.id, "tx-1");

    const otherThread = repo.createPending({
      chatId: "-1001",
      messageThreadId: "99",
      messageId: "11",
      telegramUserId: "777",
      rawText: "#еда 200 ужин",
      parsedAmount: "200.00",
      parsedTag: "#еда"
    });
    repo.markSuccess(otherThread.id, "tx-2");

    const latest = repo.createPending({
      chatId: "-1001",
      messageThreadId: "42",
      messageId: "12",
      telegramUserId: "777",
      rawText: "#кофе 300",
      parsedAmount: "300.00",
      parsedTag: "#кофе"
    });
    repo.markSuccess(latest.id, "tx-3");

    expect(
      repo.findLastSuccessfulByUser({
        chatId: "-1001",
        messageThreadId: "42",
        telegramUserId: "777"
      })
    ).toMatchObject({
      id: latest.id,
      fireflyTransactionId: "tx-3",
      parsedAmount: "300.00",
      parsedTag: "#кофе"
    });
  });

  test("db healthcheck returns true", () => {
    expect(repo.healthcheck()).toBe(true);
  });

  test("adds spender_alias to existing processed_messages tables without losing rows", () => {
    const oldDb = openDatabase(":memory:");
    oldDb.exec(`
      CREATE TABLE processed_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id TEXT NOT NULL,
        message_thread_id TEXT,
        message_id TEXT NOT NULL,
        telegram_user_id TEXT,
        firefly_transaction_id TEXT,
        status TEXT NOT NULL,
        raw_text TEXT NOT NULL,
        parsed_amount TEXT,
        parsed_tag TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT,
        UNIQUE(chat_id, message_id)
      );

      INSERT INTO processed_messages (
        chat_id,
        message_id,
        telegram_user_id,
        status,
        raw_text,
        created_at
      )
      VALUES ('-1001', '99', '777', 'success', '#food 10', '2026-05-05T00:00:00.000Z');
    `);

    runMigrations(oldDb);
    const migratedRepo = new ProcessedMessagesRepo(oldDb);
    const existing = migratedRepo.findByTelegramMessage("-1001", "99");

    expect(existing).toMatchObject({
      messageId: "99",
      spenderAlias: null
    });

    const row = migratedRepo.createPending({
      chatId: "-1001",
      messageId: "100",
      telegramUserId: "888",
      spenderAlias: "masha",
      rawText: "#food 20",
      parsedAmount: "20.00",
      parsedTag: "#food"
    });

    expect(row.spenderAlias).toBe("masha");
    oldDb.close();
  });
});
