import { describe, expect, test } from "vitest";
import { normalizeAmount } from "../src/parser/normalizeAmount.js";

describe("normalizeAmount", () => {
  test.each([
    ["1250", "1250.00"],
    ["1 250", "1250.00"],
    ["1250,50", "1250.50"],
    ["1250.50", "1250.50"],
    ["-1250", "1250.00"]
  ])("normalizes %s to %s", (input, expected) => {
    expect(normalizeAmount(input)).toEqual({
      ok: true,
      amount: expected,
      amountText: input
    });
  });

  test.each([
    ["1,250", "ambiguous_amount"],
    ["1.250", "ambiguous_amount"],
    ["abc", "invalid_amount"],
    ["", "missing_amount"]
  ])("rejects %s as %s", (input, code) => {
    expect(normalizeAmount(input)).toEqual({
      ok: false,
      code,
      amountText: input
    });
  });
});
