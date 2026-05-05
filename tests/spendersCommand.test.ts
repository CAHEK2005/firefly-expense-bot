import { describe, expect, test } from "vitest";
import { buildSpendersText } from "../src/commands/spenders.js";

describe("buildSpendersText", () => {
  test("lists configured spenders and fallback behavior", () => {
    expect(
      buildSpendersText({
        "123456789": { alias: "ivan" },
        "987654321": { alias: "masha" }
      })
    ).toBe(
      [
        "Configured spenders:",
        "",
        "123456789 → ivan",
        "987654321 → masha",
        "",
        "Unknown Telegram IDs use fallback: spender:telegram-<id>"
      ].join("\n")
    );
  });
});
