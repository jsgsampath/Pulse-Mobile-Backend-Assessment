import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { schema } from './schema';

export const CALLER_PHONE = '+910000000001';
export const CALLER_ID = 'caller_seed';
export const ASHA_ID = 'listener_asha';

export function createDatabase(filename = ':memory:') {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  if (filename !== ':memory:' && schemaNeedsMigration(db)) {
    const backupPath = uniqueBackupPath(filename);
    db.prepare('VACUUM INTO ?').run(backupPath);
    console.info(`SQLite migration backup created at ${backupPath}`);
  }
  db.pragma('journal_mode = WAL');
  db.exec(schema);
  migrateSchema(db);
  const now = Date.now();
  const seed = db.transaction(() => {
    db.prepare(`INSERT OR IGNORE INTO users(id, phone_number, created_at, updated_at, account_status)
      VALUES (?, ?, ?, ?, 'active')`).run(CALLER_ID, CALLER_PHONE, now, now);
    db.prepare('INSERT OR IGNORE INTO wallets(user_id, balance, updated_at) VALUES (?, 0, ?)').run(CALLER_ID, now);
    db.prepare('INSERT OR IGNORE INTO listeners(id, name, bio, created_at) VALUES (?, ?, ?, ?)').run(ASHA_ID, 'Asha', 'A warm, thoughtful listener who is here for a good conversation.', now);
  });
  seed();
  return db;
}

function schemaNeedsMigration(db: Database.Database) {
  const tables = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(row => row.name));
  if (!tables.has('users') && !tables.has('calls')) return false;
  const columns = (table: string) => new Set((db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(column => column.name));
  const users = tables.has('users') ? columns('users') : new Set<string>();
  const calls = tables.has('calls') ? columns('calls') : new Set<string>();
  return (tables.has('users') && (!users.has('phone_number') || !users.has('updated_at') || !users.has('account_status')))
    || (tables.has('calls') && (!calls.has('caller_id') || !calls.has('duration_seconds') || !calls.has('start_wallet_balance')
      || !calls.has('ending_wallet_balance') || !calls.has('end_reason') || !calls.has('created_at')));
}

function uniqueBackupPath(filename: string) {
  const base = `${path.resolve(filename)}.pre-migration-${Date.now()}-${process.pid}`;
  let candidate = `${base}.bak`;
  let suffix = 1;
  while (fs.existsSync(candidate)) candidate = `${base}-${suffix++}.bak`;
  return candidate;
}

function migrateSchema(db: Database.Database) {
  const migrate = db.transaction(() => {
    let userColumns = new Set((db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map(column => column.name));
    if (userColumns.has('phone') && !userColumns.has('phone_number')) {
      db.exec('ALTER TABLE users RENAME COLUMN phone TO phone_number');
      userColumns.delete('phone');
      userColumns.add('phone_number');
    }
    if (!userColumns.has('phone_number')) db.exec('ALTER TABLE users ADD COLUMN phone_number TEXT');
    if (!userColumns.has('updated_at')) db.exec('ALTER TABLE users ADD COLUMN updated_at INTEGER');
    if (!userColumns.has('account_status')) db.exec("ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'disabled'))");
    db.exec(`UPDATE users SET updated_at = created_at WHERE updated_at IS NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS users_phone_number ON users(phone_number);`);

    let columns = new Set((db.prepare('PRAGMA table_info(calls)').all() as Array<{ name: string }>).map(column => column.name));
    if (columns.has('user_id') && !columns.has('caller_id')) {
      db.exec('ALTER TABLE calls RENAME COLUMN user_id TO caller_id');
      columns.delete('user_id');
      columns.add('caller_id');
    }
    if (!columns.has('duration_seconds')) db.exec('ALTER TABLE calls ADD COLUMN duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0)');
    if (!columns.has('start_wallet_balance')) db.exec('ALTER TABLE calls ADD COLUMN start_wallet_balance INTEGER CHECK (start_wallet_balance IS NULL OR start_wallet_balance >= 0)');
    if (!columns.has('ending_wallet_balance')) db.exec('ALTER TABLE calls ADD COLUMN ending_wallet_balance INTEGER CHECK (ending_wallet_balance IS NULL OR ending_wallet_balance >= 0)');
    if (!columns.has('end_reason')) db.exec("ALTER TABLE calls ADD COLUMN end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('manual', 'insufficient_balance'))");
    if (!columns.has('created_at')) db.exec('ALTER TABLE calls ADD COLUMN created_at INTEGER');

    db.exec(`UPDATE calls SET created_at = started_at WHERE created_at IS NULL;
      UPDATE calls SET duration_seconds = MAX(0, CAST((ended_at - started_at) / 1000 AS INTEGER))
      WHERE status = 'ended' AND ended_at IS NOT NULL AND duration_seconds = 0;
      CREATE UNIQUE INDEX IF NOT EXISTS one_active_call_per_caller ON calls(caller_id) WHERE status = 'active';
      CREATE INDEX IF NOT EXISTS calls_caller_started ON calls(caller_id, started_at DESC, id DESC);`);
  });
  migrate();
}
