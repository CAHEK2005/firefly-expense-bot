import type { Context } from "grammy";
import type { Logger } from "pino";
import type { FireflyClient } from "../firefly/fireflyClient.js";
import type { ProcessedMessagesRepo } from "../db/processedMessagesRepo.js";
import { formatAmountRub, getThreadReplyOptions } from "../bot/replies.js";
import type { MessageScope } from "../bot/handlers.js";

export type UndoDeps = {
  repo: ProcessedMessagesRepo;
  fireflyClient: FireflyClient;
  logger: Logger;
};

export async function handleUndo(ctx: Context, scope: MessageScope, deps: UndoDeps): Promise<void> {
  if (!scope.telegramUserId) {
    await ctx.reply("⚠️ Не смог определить автора сообщения.", getThreadReplyOptions(ctx));
    return;
  }

  const record = deps.repo.findLastSuccessfulByUser({
    chatId: scope.chatId,
    messageThreadId: scope.messageThreadId,
    telegramUserId: scope.telegramUserId
  });

  if (!record?.fireflyTransactionId) {
    await ctx.reply("⚠️ Не нашел транзакцию для удаления.", getThreadReplyOptions(ctx));
    return;
  }

  deps.logger.info(
    {
      chat_id: scope.chatId,
      message_thread_id: scope.messageThreadId,
      message_id: scope.messageId,
      firefly_transaction_id: record.fireflyTransactionId
    },
    "undo_started"
  );

  try {
    await deps.fireflyClient.deleteTransaction(record.fireflyTransactionId);
    deps.repo.markUndone(record.id);

    await ctx.reply(
      `↩️ Удалил последнюю транзакцию: ${record.parsedTag ?? "расход"} — ${
        record.parsedAmount ? formatAmountRub(record.parsedAmount) : "сумма неизвестна"
      }`,
      getThreadReplyOptions(ctx)
    );

    deps.logger.info(
      {
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        firefly_transaction_id: record.fireflyTransactionId
      },
      "undo_success"
    );
  } catch (error) {
    deps.logger.error(
      {
        err: error,
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        firefly_transaction_id: record.fireflyTransactionId
      },
      "undo_failed"
    );
    await ctx.reply("❌ Не смог удалить транзакцию в Firefly III. Попробуй позже.", getThreadReplyOptions(ctx));
  }
}
