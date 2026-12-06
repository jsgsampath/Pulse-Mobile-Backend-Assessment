import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createDatabase, CALLER_ID, ASHA_ID } from '../src/database';
import { CallService } from '../src/services/callService';

describe('SQLite persistence', () => {
  it('keeps completed call history across database reopen and repeatable initialization', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-sqlite-'));
    const filename = path.join(directory, 'pulse.sqlite');
    let db = createDatabase(filename);
    let now = 1_800_000_000_000;
    try {
      db.prepare('UPDATE wallets SET balance = 12 WHERE user_id = ?').run(CALLER_ID);
      const calls = new CallService(db, () => now);
      const started = calls.start(CALLER_ID, ASHA_ID);
      now += 65_432;
      const ended = calls.end(CALLER_ID, started.id);
      expect(ended.totalCharged).toBe(2);
      db.close();

      db = createDatabase(filename);
      const history = new CallService(db, () => now).history(CALLER_ID, 20, 0);
      expect(history.items).toHaveLength(1);
      expect(history.items[0]).toMatchObject({ id: started.id, status: 'completed', durationSeconds: 65, totalCharged: 2, startWalletBalance: 12, endingWalletBalance: 10 });
      expect((db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(CALLER_ID) as { balance: number }).balance).toBe(10);
      expect((db.prepare('SELECT COUNT(*) AS count FROM users WHERE id = ?').get(CALLER_ID) as { count: number }).count).toBe(1);
    } finally {
      db.close();
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  it('migrates legacy user_id call rows without removing their call history', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-migration-'));
    const filename = path.join(directory, 'pulse.sqlite');
    const startedAt = 1_700_000_000_000;
    const id = '10a4a9d3-7a8c-4bc0-865c-1245f761a7bb';
    const legacy = new Database(filename);
    legacy.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, phone TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
      CREATE TABLE listeners (id TEXT PRIMARY KEY, name TEXT NOT NULL, bio TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE wallets (user_id TEXT PRIMARY KEY, balance INTEGER NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE calls (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, listener_id TEXT NOT NULL, status TEXT NOT NULL,
        started_at INTEGER NOT NULL, ended_at INTEGER, charged_minutes INTEGER NOT NULL DEFAULT 0,
        total_charged INTEGER NOT NULL DEFAULT 0
      );`);
    legacy.prepare('INSERT INTO users(id, phone, created_at) VALUES (?, ?, ?)').run(CALLER_ID, '+910000000001', startedAt);
    legacy.prepare('INSERT INTO listeners(id, name, bio, created_at) VALUES (?, ?, ?, ?)').run(ASHA_ID, 'Asha', 'Listener', startedAt);
    legacy.prepare('INSERT INTO wallets(user_id, balance, updated_at) VALUES (?, ?, ?)').run(CALLER_ID, 8, startedAt);
    legacy.prepare(`INSERT INTO calls(id, user_id, listener_id, status, started_at, ended_at, charged_minutes, total_charged)
      VALUES (?, ?, ?, 'ended', ?, ?, 1, 1)`).run(id, CALLER_ID, ASHA_ID, startedAt, startedAt + 65_000);
    legacy.close();

    let db = createDatabase(filename);
    try {
      const columns = (db.prepare('PRAGMA table_info(calls)').all() as Array<{ name: string }>).map(column => column.name);
      const userColumns = (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map(column => column.name);
      expect(columns).toContain('caller_id');
      expect(columns).toContain('duration_seconds');
      expect(columns).toContain('end_reason');
      expect(columns).toContain('created_at');
      expect(userColumns).toContain('phone_number');
      expect(userColumns).toContain('updated_at');
      expect(userColumns).toContain('account_status');
      expect((db.prepare('SELECT phone_number, updated_at, account_status FROM users WHERE id = ?').get(CALLER_ID) as {
        phone_number: string; updated_at: number; account_status: string;
      })).toEqual({ phone_number: '+910000000001', updated_at: startedAt, account_status: 'active' });
      const backups = fs.readdirSync(directory).filter(name => name.startsWith('pulse.sqlite.pre-migration-') && name.endsWith('.bak'));
      expect(backups).toHaveLength(1);
      const backupDb = new Database(path.join(directory, backups[0]!), { readonly: true });
      try {
        expect((backupDb.prepare('SELECT COUNT(*) AS count FROM calls').get() as { count: number }).count).toBe(1);
        expect((backupDb.prepare('SELECT phone FROM users WHERE id = ?').get(CALLER_ID) as { phone: string }).phone).toBe('+910000000001');
      } finally {
        backupDb.close();
      }
      const history = new CallService(db, () => startedAt + 65_000).history(CALLER_ID, 20, 0);
      expect(history.items).toHaveLength(1);
      expect(history.items[0]).toMatchObject({ id, status: 'ended', durationSeconds: 65, totalCharged: 1 });
      db.close();
      db = createDatabase(filename);
      expect((db.prepare('SELECT COUNT(*) AS count FROM calls').get() as { count: number }).count).toBe(1);
      expect(fs.readdirSync(directory).filter(name => name.startsWith('pulse.sqlite.pre-migration-') && name.endsWith('.bak'))).toHaveLength(1);
    } finally {
      db.close();
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
