import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { ApiError } from '../utils/errors';

export class WalletService {
  constructor(private db: Database.Database, private clock: () => number) {}

  get(userId: string) {
    const row = this.db.prepare('SELECT balance, updated_at FROM wallets WHERE user_id = ?').get(userId) as
      { balance: number; updated_at: number } | undefined;
    if (!row) throw new ApiError(404, 'Wallet not found', 'WALLET_NOT_FOUND');
    return { balance: row.balance, currency: 'INR', updatedAt: new Date(row.updated_at).toISOString() };
  }

  topUp(userId: string, amount: number) {
    const now = this.clock();
    const update = this.db.transaction(() => {
      const wallet = this.db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(userId) as { balance: number } | undefined;
      if (!wallet) throw new ApiError(404, 'Wallet not found', 'WALLET_NOT_FOUND');
      this.db.prepare('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE user_id = ?').run(amount, now, userId);
      this.db.prepare(`INSERT INTO transactions(id, user_id, kind, amount, created_at)
        VALUES (?, ?, 'topup', ?, ?)`).run(randomUUID(), userId, amount, now);
      return wallet.balance + amount;
    });
    return { balance: update(), currency: 'INR' };
  }
}
