import { Bot, type Context } from "grammy";
import type { Logger } from "pino";
import type { SpenderMap } from "../botConfig.js";
import type { CategoryMap } from "../categories/categoryMap.js";
import type { AppConfig } from "../config.js";
import type { ProcessedMessagesRepo } from "../db/processedMessagesRepo.js";
import type { FireflyClient } from "../firefly/fireflyClient.js";
import { buildCategoriesText } from "../commands/categories.js";
import { buildDebugText } from "../commands/debug.js";
import { buildHelpText } from "../commands/help.js";
import { buildStatusText } from "../commands/status.js";
import { buildSpendersText } from "../commands/spenders.js";
import { handleUndo } from "../commands/undo.js";
import { evaluateChatThreadScope, handleExpenseText, type MessageLike, type MessageScope } from "./handlers.js";
import { getThreadReplyOptions } from "./replies.js";

export type CreateBotDeps = {
  categoryMap: CategoryMap;
  spenders: SpenderMap;
  repo: ProcessedMessagesRepo;
  fireflyClient: FireflyClient;
  logger: Logger;
};

export function createBot(config: AppConfig, deps: CreateBotDeps): Bot {
  const bot = new Bot(config.telegramBotToken);

  bot.command("help", async (ctx) => {
    if (!getAllowedCommandScope(ctx, config)) {
      return;
    }

    await ctx.reply(buildHelpText(), getThreadReplyOptions(ctx));
  });

  bot.command("categories", async (ctx) => {
    if (!getAllowedCommandScope(ctx, config)) {
      return;
    }

    await ctx.reply(buildCategoriesText(deps.categoryMap), getThreadReplyOptions(ctx));
  });

  bot.command("spenders", async (ctx) => {
    if (!getAllowedCommandScope(ctx, config)) {
      return;
    }

    await ctx.reply(buildSpendersText(deps.spenders), getThreadReplyOptions(ctx));
  });

  bot.command("status", async (ctx) => {
    if (!getAllowedCommandScope(ctx, config)) {
      return;
    }

    await ctx.reply(
      buildStatusText({
        botOk: true,
        dbOk: deps.repo.healthcheck(),
        fireflyOk: await deps.fireflyClient.healthcheck()
      }),
      getThreadReplyOptions(ctx)
    );
  });

  bot.command("undo", async (ctx) => {
    const scope = getAllowedCommandScope(ctx, config);

    if (!scope) {
      return;
    }

    await handleUndo(ctx, scope, deps);
  });

  if (config.enableDebugCommand) {
    bot.command("debug", async (ctx) => {
      const message = ctx.message as MessageLike | undefined;

      if (!message) {
        return;
      }

      await ctx.reply(buildDebugText(message), getThreadReplyOptions(ctx));
    });
  }

  bot.on("message:text", async (ctx) => {
    await handleExpenseText(ctx, {
      config,
      categoryMap: deps.categoryMap,
      spenders: deps.spenders,
      repo: deps.repo,
      fireflyClient: deps.fireflyClient,
      logger: deps.logger
    });
  });

  bot.catch((error) => {
    deps.logger.error({ err: error.error }, "bot_error");
  });

  return bot;
}

function getAllowedCommandScope(ctx: Context, config: AppConfig): MessageScope | null {
  const message = ctx.message as MessageLike | undefined;

  if (!message) {
    return null;
  }

  const decision = evaluateChatThreadScope(message, config);
  return decision.ok ? decision.scope : null;
}
