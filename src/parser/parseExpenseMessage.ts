import type { CategoryMap } from "../categories/categoryMap.js";
import { normalizeAmount } from "./normalizeAmount.js";

export type ParsedExpense = {
  tag: string;
  amount: string;
  note: string;
};

export type ExpenseParseErrorCode = "unknown_category" | "missing_amount" | "ambiguous_amount" | "invalid_amount";

export type ExpenseParseError = {
  ok: false;
  code: ExpenseParseErrorCode;
  tag?: string;
  amountText?: string;
};

export type ExpenseParseSuccess = {
  ok: true;
  expense: ParsedExpense;
};

export type ExpenseParseResult = ExpenseParseSuccess | ExpenseParseError;

const HASHTAG_PATTERN = /#[\p{L}\p{N}_]+/gu;
const AMOUNT_PATTERN = /(?<![\p{L}\p{N}_#])[-+]?\d+(?: \d{3})*(?:[,.]\d{1,3})?(?![\p{L}\p{N}_])/gu;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeTag(tag: string): string {
  return tag.toLocaleLowerCase("ru-RU");
}

export function parseExpenseMessage(text: string, categoryMap: CategoryMap): ExpenseParseResult {
  const hashtags = Array.from(text.matchAll(HASHTAG_PATTERN), (match) => match[0]);
  const knownTag = hashtags.map(normalizeTag).find((tag) => categoryMap[tag]);

  if (!knownTag) {
    if (hashtags.length > 0) {
      return {
        ok: false,
        code: "unknown_category",
        tag: normalizeTag(hashtags[0] ?? "")
      };
    }

    return {
      ok: false,
      code: "unknown_category"
    };
  }

  const category = categoryMap[knownTag];
  const amountMatches = Array.from(text.matchAll(AMOUNT_PATTERN), (match) => match[0]);

  for (const amountText of amountMatches) {
    const amountResult = normalizeAmount(amountText);

    if (!amountResult.ok) {
      if (amountResult.code === "ambiguous_amount") {
        return {
          ok: false,
          code: "ambiguous_amount",
          amountText
        };
      }

      continue;
    }

    const note = text
      .replace(new RegExp(escapeRegExp(knownTag), "iu"), " ")
      .replace(new RegExp(escapeRegExp(amountText), "u"), " ")
      .replace(/\s+/g, " ")
      .trim();

    return {
      ok: true,
      expense: {
        tag: knownTag,
        amount: amountResult.amount,
        note: note || category.displayName
      }
    };
  }

  return {
    ok: false,
    code: "missing_amount"
  };
}
