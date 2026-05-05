import type { CategoryDefinition } from "../categories/categoryMap.js";
import type { AppConfig } from "../config.js";
import type { MessageScope } from "../bot/handlers.js";
import type { ParsedExpense } from "../parser/parseExpenseMessage.js";
import type { CreateWithdrawalInput, CreateWithdrawalResult } from "./fireflyClient.js";

export { type CreateWithdrawalInput, type CreateWithdrawalResult };

export type BuildWithdrawalInput = {
  config: AppConfig;
  scope: MessageScope;
  expense: ParsedExpense;
  category: CategoryDefinition;
  spenderAlias: string;
  rawText: string;
  date: string;
};

export function buildWithdrawalInput(input: BuildWithdrawalInput): CreateWithdrawalInput {
  const metadata = [
    `chat_id=${input.scope.chatId}`,
    `message_id=${input.scope.messageId}`,
    `thread_id=${input.scope.messageThreadId ?? ""}`,
    `user_id=${input.scope.telegramUserId ?? ""}`,
    `spender_alias=${input.spenderAlias}`
  ].join(",");

  return {
    date: input.date,
    amount: input.expense.amount,
    description: input.expense.note,
    sourceAccountId: input.config.fireflySourceAccountId,
    destinationName: input.category.displayName,
    categoryId: input.category.fireflyCategoryId,
    currencyCode: input.config.fireflyDefaultCurrency,
    notes: `telegram:${metadata}\n${input.rawText}`,
    externalId: `telegram:${input.scope.chatId}:${input.scope.messageId}`,
    tags: [`spender:${input.spenderAlias}`]
  };
}
