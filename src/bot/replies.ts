import type { Context } from "grammy";
import type { CategoryMap } from "../categories/categoryMap.js";
import type { ExpenseParseError, ParsedExpense } from "../parser/parseExpenseMessage.js";

export function getThreadReplyOptions(ctx: Context): Parameters<Context["reply"]>[1] {
  const messageThreadId = ctx.message?.message_thread_id;
  return messageThreadId === undefined ? undefined : { message_thread_id: messageThreadId };
}

export function buildSuccessReply(expense: ParsedExpense, spenderAlias: string): string {
  return `✅ Записал: ${expense.tag} — ${formatAmountRub(expense.amount)} — ${expense.note} — ${spenderAlias}`;
}

export function buildMissingTelegramUserReply(): string {
  return "⚠️ Не смог определить Telegram ID автора сообщения.";
}

export function buildParseErrorReply(error: ExpenseParseError, categoryMap: CategoryMap): string {
  if (error.code === "unknown_category") {
    return `⚠️ Неизвестная категория: ${error.tag ?? "не указана"}\n\nНапиши /categories, чтобы увидеть доступные категории.`;
  }

  if (error.code === "missing_amount") {
    return "⚠️ Не нашел сумму.\n\nПример:\n#еда 1250 обед";
  }

  if (error.code === "ambiguous_amount") {
    return `⚠️ Не понял сумму: ${error.amountText ?? ""}\n\nИспользуй формат:\n1250\n1 250\n1250,50`;
  }

  const categories = Object.keys(categoryMap).join(", ");
  return `⚠️ Не смог разобрать расход. Проверь сумму и категорию.\n\nКатегории: ${categories}`;
}

export function buildFireflyFailureReply(): string {
  return "❌ Не смог записать расход в Firefly III. Попробуй позже.";
}

export function formatAmountRub(amount: string): string {
  const [integerPart = "0", decimalPart = ""] = amount.split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  if (!decimalPart || /^0+$/.test(decimalPart)) {
    return `${grouped} ₽`;
  }

  return `${grouped},${decimalPart.padEnd(2, "0")} ₽`;
}
