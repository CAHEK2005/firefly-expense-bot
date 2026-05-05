import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadBotConfig, resolveSpenderAlias } from "../src/botConfig.js";

const tempDirs: string[] = [];

function writeTempConfig(content: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "telegram-firefly-bot-"));
  tempDirs.push(dir);
  const path = join(dir, "bot-config.json");
  writeFileSync(path, typeof content === "string" ? content : JSON.stringify(content), "utf8");
  return path;
}

describe("bot config", () => {
  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("loads spenders and categories from JSON", () => {
    const path = writeTempConfig({
      spenders: {
        "123456789": { alias: "ivan" },
        "987654321": { alias: "masha" }
      },
      categories: {
        "#Food": { fireflyCategoryId: "12", displayName: "Food" },
        "#transport": { fireflyCategoryId: "15", displayName: "Transport" }
      }
    });

    expect(loadBotConfig(path)).toEqual({
      spenders: {
        "123456789": { alias: "ivan" },
        "987654321": { alias: "masha" }
      },
      categories: {
        "#food": { fireflyCategoryId: "12", displayName: "Food" },
        "#transport": { fireflyCategoryId: "15", displayName: "Transport" }
      }
    });
  });

  test.each([
    ["missing file", () => join(tmpdir(), "definitely-missing-bot-config.json"), /Unable to read bot config/],
    ["invalid json", () => writeTempConfig("{not-json"), /Invalid bot config JSON/],
    [
      "empty alias",
      () => writeTempConfig({ spenders: { "123": { alias: "" } }, categories: { "#food": { fireflyCategoryId: "12", displayName: "Food" } } }),
      /Invalid bot config/
    ],
    [
      "alias with spaces",
      () => writeTempConfig({ spenders: { "123": { alias: "ivan petrov" } }, categories: { "#food": { fireflyCategoryId: "12", displayName: "Food" } } }),
      /Invalid bot config/
    ],
    [
      "category without hashtag",
      () => writeTempConfig({ spenders: { "123": { alias: "ivan" } }, categories: { food: { fireflyCategoryId: "12", displayName: "Food" } } }),
      /Invalid bot config/
    ]
  ])("rejects %s", (_name, getPath, errorPattern) => {
    expect(() => loadBotConfig(getPath())).toThrow(errorPattern);
  });

  test("resolves configured spenders and falls back for unknown Telegram IDs", () => {
    const spenders = {
      "123456789": { alias: "ivan" }
    };

    expect(resolveSpenderAlias(spenders, "123456789")).toEqual({
      ok: true,
      alias: "ivan",
      configured: true
    });
    expect(resolveSpenderAlias(spenders, "777")).toEqual({
      ok: true,
      alias: "telegram-777",
      configured: false
    });
    expect(resolveSpenderAlias(spenders, null)).toEqual({
      ok: false,
      code: "missing_telegram_user_id"
    });
  });
});
