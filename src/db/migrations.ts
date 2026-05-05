import type Database from "better-sqlite3";

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS processed_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT NOT NULL,
      message_thread_id TEXT,
      message_id TEXT NOT NULL,
      telegram_user_id TEXT,
      spender_alias TEXT,
      firefly_transaction_id TEXT,
      status TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      parsed_amount TEXT,
      parsed_tag TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT,
      UNIQUE(chat_id, message_id)
    );

    CREATE INDEX IF NOT EXISTS idx_processed_messages_undo
      ON processed_messages (
        chat_id,
        message_thread_id,
        telegram_user_id,
        status,
        created_at,
        id
      );
  `);

  addColumnIfMissing(db, "processed_messages", "spender_alias", "TEXT");
}

function addColumnIfMissing(db: Database.Database, tableName: string, columnName: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;

  if (columns.some((column) => column.name === columnName)) {
    return;
  }

  db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition};`);
}
