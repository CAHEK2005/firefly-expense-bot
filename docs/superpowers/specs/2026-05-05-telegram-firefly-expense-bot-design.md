# Telegram Firefly Expense Bot Design

## Goal

Build a Node.js 22+ TypeScript Telegram bot that records whitelisted hashtag expenses from one allowed Telegram group topic into Firefly III through the REST API.

## Scope

The MVP handles withdrawals only. It listens via polling, filters messages by `TELEGRAM_ALLOWED_CHAT_ID` and optional `TELEGRAM_ALLOWED_THREAD_ID`, parses messages with known category hashtags and amounts, creates a Firefly III withdrawal, stores processing state in SQLite, and replies in the same Telegram topic.

Messages outside the allowed chat/thread are ignored. Messages without any hashtag are ignored. Messages with hashtags that are not in the whitelist receive a helpful unknown-category reply.

## Architecture

The app is split into small modules:

- `config`: reads and validates environment variables with Zod.
- `parser`: extracts hashtag, amount, and note without depending on Telegram or Firefly.
- `categories`: central whitelist used by parser and commands.
- `db`: owns SQLite connection, migration, and `processed_messages` repository.
- `firefly`: wraps Firefly III HTTP requests and typed API errors.
- `commands`: renders command replies and implements `/undo`.
- `bot`: wires grammY handlers, filtering, deduplication, parsing, persistence, Firefly calls, and replies.

## Data Flow

1. grammY receives a text message.
2. Handler ignores wrong chat, wrong thread, commands handled elsewhere, and plain messages without hashtags.
3. Handler checks `processed_messages` by `(chat_id, message_id)`.
4. Parser validates category and amount.
5. Repository inserts a `pending` row.
6. Firefly client posts a withdrawal to `/api/v1/transactions` with `Authorization: Bearer <token>`.
7. Repository marks row `success` with the Firefly transaction ID.
8. Bot replies in the same thread.

If Firefly fails, the local row is marked `failed` and the user gets a generic retry message. Tokens are never logged.

## Idempotency

SQLite has a unique `(chat_id, message_id)` index. Firefly payload includes `error_if_duplicate_hash: true` and an `external_id` derived from Telegram identifiers. Notes also include `telegram:chat_id=...,message_id=...,user_id=...` plus the raw text.

## Commands

- `/help`: explains format and commands.
- `/categories`: lists category whitelist.
- `/status`: checks bot, DB, and Firefly `/api/v1/about/user`.
- `/undo`: deletes the latest successful transaction by the same Telegram user in the same chat/thread and marks it `undone`.
- `/debug`: when enabled, replies with chat/thread/message IDs.

## Testing

Vitest covers amount normalization, expense parsing, Firefly client HTTP behavior, and repository behavior. Firefly tests use mocked fetch and never call a real Firefly III instance.

