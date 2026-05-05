import { readFileSync } from "node:fs";
import { z } from "zod";
import type { CategoryMap } from "./categories/categoryMap.js";

export type SpenderDefinition = {
  alias: string;
};

export type SpenderMap = Record<string, SpenderDefinition>;

export type BotConfig = {
  spenders: SpenderMap;
  categories: CategoryMap;
};

export type SpenderResolution =
  | {
      ok: true;
      alias: string;
      configured: boolean;
    }
  | {
      ok: false;
      code: "missing_telegram_user_id";
    };

const aliasSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !/\s/.test(value), "Alias must not contain spaces");

const rawBotConfigSchema = z.object({
  spenders: z.record(z.string().trim().min(1), z.object({ alias: aliasSchema })).default({}),
  categories: z.record(
    z
      .string()
      .trim()
      .min(2)
      .refine((value) => value.startsWith("#"), "Category tag must start with #"),
    z.object({
      fireflyCategoryId: z.string().trim().min(1),
      displayName: z.string().trim().min(1)
    })
  )
});

export function loadBotConfig(path: string): BotConfig {
  let raw: string;

  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    throw new Error(`Unable to read bot config at ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }

  let json: unknown;

  try {
    json = JSON.parse(raw) as unknown;
  } catch (error) {
    throw new Error(`Invalid bot config JSON at ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }

  const parsed = rawBotConfigSchema.safeParse(json);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "config"}: ${issue.message}`)
      .join("; ");

    throw new Error(`Invalid bot config at ${path}: ${details}`);
  }

  return {
    spenders: parsed.data.spenders,
    categories: normalizeCategoryKeys(parsed.data.categories)
  };
}

export function resolveSpenderAlias(spenders: SpenderMap, telegramUserId: string | null): SpenderResolution {
  if (!telegramUserId) {
    return {
      ok: false,
      code: "missing_telegram_user_id"
    };
  }

  const spender = spenders[telegramUserId];

  if (spender) {
    return {
      ok: true,
      alias: spender.alias,
      configured: true
    };
  }

  return {
    ok: true,
    alias: `telegram-${telegramUserId}`,
    configured: false
  };
}

function normalizeCategoryKeys(categories: CategoryMap): CategoryMap {
  return Object.fromEntries(
    Object.entries(categories).map(([tag, category]) => [tag.toLocaleLowerCase("ru-RU"), category])
  );
}
