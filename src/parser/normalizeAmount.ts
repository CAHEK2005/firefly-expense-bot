export type AmountParseErrorCode = "missing_amount" | "ambiguous_amount" | "invalid_amount";

export type AmountParseError = {
  ok: false;
  code: AmountParseErrorCode;
  amountText: string;
};

export type AmountParseSuccess = {
  ok: true;
  amount: string;
  amountText: string;
};

export type AmountParseResult = AmountParseSuccess | AmountParseError;

export function normalizeAmount(amountText: string): AmountParseResult {
  const original = amountText;
  const trimmed = amountText.trim();

  if (!trimmed) {
    return {
      ok: false,
      code: "missing_amount",
      amountText: original
    };
  }

  const unsigned = trimmed.replace(/^[+-]/, "");

  if (/[,.]\d{3}$/.test(unsigned)) {
    return {
      ok: false,
      code: "ambiguous_amount",
      amountText: original
    };
  }

  if (!/^\d+(?: \d{3})*(?:[,.]\d{1,2})?$/.test(unsigned)) {
    return {
      ok: false,
      code: "invalid_amount",
      amountText: original
    };
  }

  const normalized = unsigned.replaceAll(" ", "").replace(",", ".");
  const [integerPart, decimalPart = ""] = normalized.split(".");

  if (!integerPart || !/^\d+$/.test(integerPart) || (decimalPart && !/^\d{1,2}$/.test(decimalPart))) {
    return {
      ok: false,
      code: "invalid_amount",
      amountText: original
    };
  }

  return {
    ok: true,
    amount: `${integerPart}.${decimalPart.padEnd(2, "0")}`,
    amountText: original
  };
}
