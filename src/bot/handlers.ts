import type { Context } from "grammy";
import type { Logger } from "pino";
import type { CategoryMap } from "../categories/categoryMap.js";
import { resolveSpenderAlias, type SpenderMap } from "../botConfig.js";
import type { AppConfig } from "../config.js";
import { DuplicateProcessedMessageError, type ProcessedMessagesRepo } from "../db/processedMessagesRepo.js";
import { buildWithdrawalInput } from "../firefly/createWithdrawal.js";
import type { FireflyClient } from "../firefly/fireflyClient.js";
import { parseExpenseMessage } from "../parser/parseExpenseMessage.js";
import {
  buildFireflyFailureReply,
  buildMissingTelegramUserReply,
  buildParseErrorReply,
  buildSuccessReply,
  getThreadReplyOptions
} from "./replies.js";

export type MessageLike = {
  chat: {
    id: number | string;
  };
  message_id: number;
  message_thread_id?: number;
  from?: {
    id: number;
  };
  text?: string;
  date?: number;
};

export type MessageScope = {
  chatId: string;
  messageThreadId: string | null;
  messageId: string;
  telegramUserId: string | null;
};

export type MessageScopeDecision =
  | {
      ok: true;
      scope: MessageScope;
    }
  | {
      ok: false;
      reason: "wrong_chat" | "wrong_thread" | "no_hashtag";
    };

const HASHTAG_PATTERN = /#[\p{L}\p{N}_]+/u;

export type HandlerDeps = {
  config: AppConfig;
  categoryMap: CategoryMap;
  spenders: SpenderMap;
  repo: ProcessedMessagesRepo;
  fireflyClient: FireflyClient;
  logger: Logger;
};

export function evaluateChatThreadScope(
  message: MessageLike,
  config: AppConfig
): Exclude<MessageScopeDecision, { reason: "no_hashtag" }> {
  const chatId = String(message.chat.id);

  if (chatId !== config.telegramAllowedChatId) {
    return {
      ok: false,
      reason: "wrong_chat"
    };
  }

  const messageThreadId = message.message_thread_id === undefined ? null : String(message.message_thread_id);

  if (config.telegramAllowedThreadId && messageThreadId !== config.telegramAllowedThreadId) {
    return {
      ok: false,
      reason: "wrong_thread"
    };
  }

  return {
    ok: true,
    scope: {
      chatId,
      messageThreadId,
      messageId: String(message.message_id),
      telegramUserId: message.from?.id === undefined ? null : String(message.from.id)
    }
  };
}

export function evaluateMessageScope(message: MessageLike, config: AppConfig): MessageScopeDecision {
  const scopeDecision = evaluateChatThreadScope(message, config);

  if (!scopeDecision.ok) {
    return scopeDecision;
  }

  if (!message.text || !HASHTAG_PATTERN.test(message.text)) {
    return {
      ok: false,
      reason: "no_hashtag"
    };
  }

  return scopeDecision;
}

export async function handleExpenseText(ctx: Context, deps: HandlerDeps): Promise<void> {
  const message = ctx.message as MessageLike | undefined;

  if (!message?.text) {
    return;
  }

  deps.logger.info(
    {
      chat_id: String(message.chat.id),
      message_thread_id: message.message_thread_id,
      message_id: String(message.message_id)
    },
    "message_received"
  );

  const scopeDecision = evaluateMessageScope(message, deps.config);

  if (!scopeDecision.ok) {
    deps.logger.debug(
      {
        reason: scopeDecision.reason,
        chat_id: String(message.chat.id),
        message_thread_id: message.message_thread_id,
        message_id: String(message.message_id)
      },
      ignoreLogEvent(scopeDecision.reason)
    );
    return;
  }

  const { scope } = scopeDecision;
  const existing = deps.repo.findByTelegramMessage(scope.chatId, scope.messageId);

  if (existing) {
    deps.logger.info(
      {
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        status: existing.status
      },
      "duplicate_message_skipped"
    );
    return;
  }

  const parseResult = parseExpenseMessage(message.text, deps.categoryMap);

  if (!parseResult.ok) {
    deps.logger.info(
      {
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        code: parseResult.code
      },
      "message_parse_failed"
    );
    await ctx.reply(buildParseErrorReply(parseResult, deps.categoryMap), getThreadReplyOptions(ctx));
    return;
  }

  const { expense } = parseResult;
  const category = deps.categoryMap[expense.tag];

  if (!category) {
    await ctx.reply(buildParseErrorReply({ ok: false, code: "unknown_category", tag: expense.tag }, deps.categoryMap), getThreadReplyOptions(ctx));
    return;
  }

  const spender = resolveSpenderAlias(deps.spenders, scope.telegramUserId);

  if (!spender.ok) {
    deps.logger.info(
      {
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        code: spender.code
      },
      "message_parse_failed"
    );
    await ctx.reply(buildMissingTelegramUserReply(), getThreadReplyOptions(ctx));
    return;
  }

  let pending;

  try {
    pending = deps.repo.createPending({
      chatId: scope.chatId,
      messageThreadId: scope.messageThreadId,
      messageId: scope.messageId,
      telegramUserId: scope.telegramUserId,
      spenderAlias: spender.alias,
      rawText: message.text,
      parsedAmount: expense.amount,
      parsedTag: expense.tag
    });
  } catch (error) {
    if (error instanceof DuplicateProcessedMessageError) {
      deps.logger.info(
        {
          chat_id: scope.chatId,
          message_thread_id: scope.messageThreadId,
          message_id: scope.messageId
        },
        "duplicate_message_skipped"
      );
      return;
    }

    throw error;
  }

  try {
    deps.logger.info(
      {
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        parsed_tag: expense.tag,
        parsed_amount: expense.amount
      },
      "transaction_create_started"
    );

    const result = await deps.fireflyClient.createWithdrawal(
      buildWithdrawalInput({
        config: deps.config,
        scope,
        expense,
        category,
        spenderAlias: spender.alias,
        rawText: message.text,
        date: telegramDateToDateString(message.date)
      })
    );

    deps.repo.markSuccess(pending.id, result.id);

    deps.logger.info(
      {
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId,
        firefly_transaction_id: result.id
      },
      "transaction_create_success"
    );

    await ctx.reply(buildSuccessReply(expense, spender.alias), getThreadReplyOptions(ctx));
  } catch (error) {
    deps.repo.markFailed(pending.id, error instanceof Error ? error.message : String(error));
    deps.logger.error(
      {
        err: error,
        chat_id: scope.chatId,
        message_thread_id: scope.messageThreadId,
        message_id: scope.messageId
      },
      "transaction_create_failed"
    );
    await ctx.reply(buildFireflyFailureReply(), getThreadReplyOptions(ctx));
  }
}

function telegramDateToDateString(date?: number): string {
  const timestamp = date === undefined ? Date.now() : date * 1000;
  return new Date(timestamp).toISOString().slice(0, 10);
}

function ignoreLogEvent(reason: "wrong_chat" | "wrong_thread" | "no_hashtag"): string {
  if (reason === "wrong_chat") {
    return "message_ignored_wrong_chat";
  }

  if (reason === "wrong_thread") {
    return "message_ignored_wrong_thread";
  }

  return "message_ignored_no_hashtag";
}
