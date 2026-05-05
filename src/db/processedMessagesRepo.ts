import type Database from "better-sqlite3";

export class DuplicateProcessedMessageError extends Error {
  constructor(chatId: string, messageId: string) {
    super(`Processed message already exists for chat_id=${chatId}, message_id=${messageId}`);
    this.name = "DuplicateProcessedMessageError";
  }
}

export type ProcessedMessage = {
  id: number;
  chatId: string;
  messageThreadId: string | null;
  messageId: string;
  telegramUserId: string | null;
  spenderAlias: string | null;
  fireflyTransactionId: string | null;
  status: string;
  rawText: string;
  parsedAmount: string | null;
  parsedTag: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string | null;
};

export type CreatePendingInput = {
  chatId: string;
  messageThreadId?: string | null;
  messageId: string;
  telegramUserId?: string | null;
  spenderAlias?: string | null;
  rawText: string;
  parsedAmount?: string | null;
  parsedTag?: string | null;
};

export type FindLastSuccessfulByUserInput = {
  chatId: string;
  messageThreadId?: string | null;
  telegramUserId: string;
};

type ProcessedMessageRow = {
  id: number;
  chat_id: string;
  message_thread_id: string | null;
  message_id: string;
  telegram_user_id: string | null;
  spender_alias: string | null;
  firefly_transaction_id: string | null;
  status: string;
  raw_text: string;
  parsed_amount: string | null;
  parsed_tag: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string | null;
};

function mapRow(row: ProcessedMessageRow | undefined): ProcessedMessage | undefined {
  if (!row) {
    return undefined;
  }

  return {
    id: row.id,
    chatId: row.chat_id,
    messageThreadId: row.message_thread_id,
    messageId: row.message_id,
    telegramUserId: row.telegram_user_id,
    spenderAlias: row.spender_alias,
    fireflyTransactionId: row.firefly_transaction_id,
    status: row.status,
    rawText: row.raw_text,
    parsedAmount: row.parsed_amount,
    parsedTag: row.parsed_tag,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class ProcessedMessagesRepo {
  constructor(private readonly db: Database.Database) {}

  findByTelegramMessage(chatId: string, messageId: string): ProcessedMessage | undefined {
    const row = this.db
      .prepare(
        `
          SELECT *
          FROM processed_messages
          WHERE chat_id = ? AND message_id = ?
        `
      )
      .get(chatId, messageId) as ProcessedMessageRow | undefined;

    return mapRow(row);
  }

  createPending(input: CreatePendingInput): ProcessedMessage {
    const now = new Date().toISOString();

    try {
      const result = this.db
        .prepare(
          `
            INSERT INTO processed_messages (
              chat_id,
              message_thread_id,
              message_id,
              telegram_user_id,
              spender_alias,
              status,
              raw_text,
              parsed_amount,
              parsed_tag,
              created_at
            )
            VALUES (
              @chatId,
              @messageThreadId,
              @messageId,
              @telegramUserId,
              @spenderAlias,
              'pending',
              @rawText,
              @parsedAmount,
              @parsedTag,
              @createdAt
            )
          `
        )
        .run({
          chatId: input.chatId,
          messageThreadId: input.messageThreadId ?? null,
          messageId: input.messageId,
          telegramUserId: input.telegramUserId ?? null,
          spenderAlias: input.spenderAlias ?? null,
          rawText: input.rawText,
          parsedAmount: input.parsedAmount ?? null,
          parsedTag: input.parsedTag ?? null,
          createdAt: now
        });

      const row = this.findById(Number(result.lastInsertRowid));
      if (!row) {
        throw new Error("Failed to read inserted processed message");
      }

      return row;
    } catch (error) {
      if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
        throw new DuplicateProcessedMessageError(input.chatId, input.messageId);
      }

      throw error;
    }
  }

  markSuccess(id: number, fireflyTransactionId: string): void {
    this.db
      .prepare(
        `
          UPDATE processed_messages
          SET status = 'success',
              firefly_transaction_id = ?,
              error_message = NULL,
              updated_at = ?
          WHERE id = ?
        `
      )
      .run(fireflyTransactionId, new Date().toISOString(), id);
  }

  markFailed(id: number, errorMessage: string): void {
    this.db
      .prepare(
        `
          UPDATE processed_messages
          SET status = 'failed',
              error_message = ?,
              updated_at = ?
          WHERE id = ?
        `
      )
      .run(errorMessage, new Date().toISOString(), id);
  }

  findLastSuccessfulByUser(input: FindLastSuccessfulByUserInput): ProcessedMessage | undefined {
    const row = this.db
      .prepare(
        `
          SELECT *
          FROM processed_messages
          WHERE chat_id = @chatId
            AND message_thread_id IS @messageThreadId
            AND telegram_user_id = @telegramUserId
            AND status = 'success'
            AND firefly_transaction_id IS NOT NULL
          ORDER BY created_at DESC, id DESC
          LIMIT 1
        `
      )
      .get({
        chatId: input.chatId,
        messageThreadId: input.messageThreadId ?? null,
        telegramUserId: input.telegramUserId
      }) as ProcessedMessageRow | undefined;

    return mapRow(row);
  }

  markUndone(id: number): void {
    this.db
      .prepare(
        `
          UPDATE processed_messages
          SET status = 'undone',
              updated_at = ?
          WHERE id = ?
        `
      )
      .run(new Date().toISOString(), id);
  }

  healthcheck(): boolean {
    const row = this.db.prepare("SELECT 1 AS ok").get() as { ok: number };
    return row.ok === 1;
  }

  private findById(id: number): ProcessedMessage | undefined {
    const row = this.db.prepare("SELECT * FROM processed_messages WHERE id = ?").get(id) as
      | ProcessedMessageRow
      | undefined;

    return mapRow(row);
  }
}
