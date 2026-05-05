import { describe, expect, test } from "vitest";
import { CATEGORY_MAP } from "../src/categories/categoryMap.js";
import { parseExpenseMessage } from "../src/parser/parseExpenseMessage.js";

describe("parseExpenseMessage", () => {
  test.each([
    ["#еда 1250 обед", { tag: "#еда", amount: "1250.00", note: "обед" }],
    ["1250 #еда обед", { tag: "#еда", amount: "1250.00", note: "обед" }],
    ["#еда -1250 обед", { tag: "#еда", amount: "1250.00", note: "обед" }],
    ["#еда 1 250 обед", { tag: "#еда", amount: "1250.00", note: "обед" }],
    ["#еда 1250,50 обед", { tag: "#еда", amount: "1250.50", note: "обед" }],
    ["#еда 1250.50 обед", { tag: "#еда", amount: "1250.50", note: "обед" }],
    ["#транспорт 89", { tag: "#транспорт", amount: "89.00", note: "Транспорт" }]
  ])("parses %s", (input, expense) => {
    expect(parseExpenseMessage(input, CATEGORY_MAP)).toEqual({
      ok: true,
      expense
    });
  });

  test("returns unknown category when message has hashtags but no known hashtag", () => {
    expect(parseExpenseMessage("#едв 1250", CATEGORY_MAP)).toEqual({
      ok: false,
      code: "unknown_category",
      tag: "#едв"
    });
  });

  test("returns missing amount for known category without an amount", () => {
    expect(parseExpenseMessage("#еда без суммы", CATEGORY_MAP)).toEqual({
      ok: false,
      code: "missing_amount"
    });
  });

  test("returns ambiguous amount for 1,250", () => {
    expect(parseExpenseMessage("#еда 1,250 обед", CATEGORY_MAP)).toEqual({
      ok: false,
      code: "ambiguous_amount",
      amountText: "1,250"
    });
  });
});
