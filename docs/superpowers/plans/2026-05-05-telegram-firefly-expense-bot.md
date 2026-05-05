# Telegram Firefly Expense Bot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a production-ready Telegram expense bot MVP that writes whitelisted topic messages to Firefly III.

**Architecture:** Build focused TypeScript modules for config, parsing, SQLite persistence, Firefly HTTP calls, command rendering, and grammY handlers. Keep behavior testable by making parsing, repository, and Firefly client independent from the bot runtime.

**Tech Stack:** Node.js 22, TypeScript, grammY, Zod, pino, better-sqlite3, Vitest, Docker.

---

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `.gitignore`

- [ ] Add npm scripts for `dev`, `build`, `start`, `test`, and `test:watch`.
- [ ] Add runtime dependencies: `grammy`, `zod`, `pino`, `better-sqlite3`.
- [ ] Add dev dependencies: `typescript`, `vitest`, `tsx`, `@types/node`, `@types/better-sqlite3`.
- [ ] Configure TypeScript for strict ESM output in `dist`.

### Task 2: Parser TDD

**Files:**
- Create: `tests/normalizeAmount.test.ts`
- Create: `tests/parser.test.ts`
- Create: `src/parser/normalizeAmount.ts`
- Create: `src/parser/parseExpenseMessage.ts`
- Create: `src/categories/categoryMap.ts`

- [ ] Write failing tests for accepted amounts: `1250`, `1 250`, `1250,50`, `1250.50`.
- [ ] Write failing tests for rejected amounts: `1,250`, `1.250`, `abc`.
- [ ] Implement amount normalization with explicit typed errors.
- [ ] Write failing parser tests for hashtag-first, amount-first, default note, missing amount, unknown category, and ambiguous amount.
- [ ] Implement parser against the category whitelist.

### Task 3: Config, Logger, and SQLite

**Files:**
- Create: `src/config.ts`
- Create: `src/logger.ts`
- Create: `src/db/db.ts`
- Create: `src/db/migrations.ts`
- Create: `src/db/processedMessagesRepo.ts`
- Create: `tests/processedMessagesRepo.test.ts`

- [ ] Validate env with Zod and defaults for `FIREFLY_DEFAULT_CURRENCY`, `BOT_DB_PATH`, `LOG_LEVEL`, `ENABLE_DEBUG_COMMAND`.
- [ ] Create SQLite connection factory and migration for `processed_messages`.
- [ ] Implement repository methods for pending, success, failure, last successful transaction, and undo.
- [ ] Test repository deduplication and `/undo` lookup behavior with an in-memory database.

### Task 4: Firefly Client TDD

**Files:**
- Create: `src/firefly/fireflyClient.ts`
- Create: `src/firefly/createWithdrawal.ts`
- Create: `src/firefly/healthcheck.ts`
- Create: `tests/fireflyClient.test.ts`

- [ ] Write failing tests for POST URL, `Authorization`, `Accept`, `Content-Type`, and transaction payload.
- [ ] Write failing tests for 401, 422, 500 typed failures.
- [ ] Implement the Firefly client with injected `fetch` for tests.
- [ ] Implement `deleteTransaction` and `healthcheck`.

### Task 5: Telegram Commands and Handlers

**Files:**
- Create: `src/commands/help.ts`
- Create: `src/commands/categories.ts`
- Create: `src/commands/status.ts`
- Create: `src/commands/undo.ts`
- Create: `src/commands/debug.ts`
- Create: `src/bot/replies.ts`
- Create: `src/bot/handlers.ts`
- Create: `src/bot/createBot.ts`
- Create: `src/index.ts`

- [ ] Render command text with stable Russian messages.
- [ ] Wire grammY command handlers.
- [ ] Wire text handler: filter chat/thread, skip no-hashtag messages, deduplicate, parse, persist, call Firefly, reply, and log.
- [ ] Keep `/debug` behind `ENABLE_DEBUG_COMMAND`.

### Task 6: Docker and Documentation

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `README.md`

- [ ] Add multi-stage Dockerfile for build and runtime.
- [ ] Add compose service with `.env` and `./data:/data`.
- [ ] Document setup, Telegram privacy mode, Firefly token, category IDs, source account ID, commands, and local verification.

### Task 7: Verification

- [ ] Run `npm install`.
- [ ] Run `npm test`.
- [ ] Run `npm run build`.
- [ ] Fix any TypeScript or test failures.

