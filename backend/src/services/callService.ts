import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { ASHA_ID } from '../database';
import type { CallHistoryPage, CallHistoryStatus, CallRow } from '../types';
import { ApiError } from '../utils/errors';

const minuteMs = 60_000;

export class CallService {
  constructor(private db: Database.Database, private clock: () => number) {}

  start(userId: string, listenerId: string) {
    if (listenerId !== ASHA_ID) throw new ApiError(404, 'Listener not found', 'LISTENER_NOT_FOUND');
    const now = this.clock();
    const startTransaction = this.db.transaction(() => {
      const active = this.db.prepare("SELECT * FROM calls WHERE caller_id = ? AND status = 'active'").get(userId) as CallRow | undefined;
      if (active) return active;
      const wallet = this.db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(userId) as { balance: number } | undefined;
      if (!wallet || wallet.balance < 1) throw new ApiError(409, 'Add wallet credits before starting a call', 'INSUFFICIENT_BALANCE');
      const id = randomUUID();
      this.db.prepare(`INSERT INTO calls(
        id, caller_id, listener_id, status, started_at, charged_minutes, total_charged,
        duration_seconds, start_wallet_balance, created_at
      ) VALUES (?, ?, ?, 'active', ?, 1, 1, 0, ?, ?)`)
        .run(id, userId, listenerId, now, wallet.balance, now);
      const debit = this.db.prepare('UPDATE wallets SET balance = balance - 1, updated_at = ? WHERE user_id = ? AND balance >= 1').run(now, userId);
      if (debit.changes !== 1) throw new ApiError(409, 'Add wallet credits before starting a call', 'INSUFFICIENT_BALANCE');
      this.db.prepare(`INSERT INTO transactions(id, user_id, call_id, kind, amount, billing_minute, created_at)
        VALUES (?, ?, ?, 'call_charge', 1, 1, ?)`).run(randomUUID(), userId, id, now);
      return this.db.prepare('SELECT * FROM calls WHERE id = ?').get(id) as CallRow;
    });
    return this.snapshot(startTransaction(), this.clock());
  }

  heartbeat(userId: string, id: string) { return this.advance(userId, id); }

  end(userId: string, id: string) {
    const now = this.clock();
    const finish = this.db.transaction(() => {
      let call = this.ownedCall(userId, id);
      if (call.status === 'active') call = this.billDueMinutes(call, now);
      if (call.status === 'active') call = this.terminate(call, now, 'manual');
      return this.db.prepare('SELECT * FROM calls WHERE id = ?').get(id) as CallRow;
    });
    return this.snapshot(finish(), now);
  }

  get(userId: string, id: string) {
    return this.snapshot(this.ownedCall(userId, id), this.clock());
  }

  history(userId: string, limit: number, offset: number): CallHistoryPage {
    const now = this.clock();
    const summary = this.readHistorySummary(userId, now);
    const rows = this.db.prepare(`SELECT calls.*, listeners.name AS listener_name, listeners.bio AS listener_bio
      FROM calls JOIN listeners ON listeners.id = calls.listener_id
      WHERE calls.caller_id = ?
      ORDER BY calls.started_at DESC, calls.id DESC LIMIT ? OFFSET ?`)
      .all(userId, limit, offset) as Array<CallRow & { listener_name: string; listener_bio: string }>;
    const total = summary.totalCalls;
    const totalDurationSeconds = summary.totalDurationSeconds;

    return {
      items: rows.map(call => ({
        id: call.id,
        listener: { id: call.listener_id, name: call.listener_name, bio: call.listener_bio, ratePerMinute: 1, currency: 'INR' as const },
        status: this.historyStatus(call),
        endReason: call.end_reason,
        startedAt: new Date(call.started_at).toISOString(),
        endedAt: call.ended_at === null ? null : new Date(call.ended_at).toISOString(),
        durationSeconds: this.durationSeconds(call, now),
        totalCharged: call.total_charged,
        startWalletBalance: call.start_wallet_balance,
        endingWalletBalance: call.ending_wallet_balance,
        currency: 'INR' as const,
      })),
      summary: {
        totalCalls: total,
        totalDurationSeconds,
        totalMinutesTalked: Math.round((totalDurationSeconds / 60) * 100) / 100,
        totalAmountSpent: summary.totalAmountSpent,
        completedCalls: summary.completedCalls,
      },
      pagination: { limit, offset, total, hasMore: offset + rows.length < total },
      total_count: total,
    };
  }

  historySummary(userId: string) {
    return this.readHistorySummary(userId, this.clock());
  }

  private advance(userId: string, id: string) {
    const now = this.clock();
    const advanceCall = this.db.transaction(() => {
      const call = this.ownedCall(userId, id);
      if (call.status === 'ended') return call;
      return this.billDueMinutes(call, now);
    });
    return this.snapshot(advanceCall(), now);
  }

  private billDueMinutes(startingCall: CallRow, now: number) {
    let call = startingCall;
    const elapsedMs = Math.max(0, now - call.started_at);
    const dueMinutes = Math.max(1, Math.ceil(elapsedMs / minuteMs));
    while (call.charged_minutes < dueMinutes) {
      const wallet = this.db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(call.caller_id) as { balance: number };
      if (wallet.balance < 1) return this.terminate(call, now, 'insufficient_balance');

      const minute = call.charged_minutes + 1;
      const debit = this.db.prepare('UPDATE wallets SET balance = balance - 1, updated_at = ? WHERE user_id = ? AND balance >= 1').run(now, call.caller_id);
      if (debit.changes !== 1) return this.terminate(call, now, 'insufficient_balance');
      this.db.prepare(`INSERT INTO transactions(id, user_id, call_id, kind, amount, billing_minute, created_at)
        VALUES (?, ?, ?, 'call_charge', 1, ?, ?)`).run(randomUUID(), call.caller_id, call.id, minute, now);
      this.db.prepare('UPDATE calls SET charged_minutes = ?, total_charged = total_charged + 1 WHERE id = ?')
        .run(minute, call.id);
      call = this.db.prepare('SELECT * FROM calls WHERE id = ?').get(call.id) as CallRow;
    }
    return call;
  }

  private terminate(call: CallRow, now: number, reason: 'manual' | 'insufficient_balance') {
    const wallet = this.db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(call.caller_id) as { balance: number };
    const durationSeconds = Math.max(0, Math.floor((now - call.started_at) / 1000));
    this.db.prepare(`UPDATE calls SET status = 'ended', ended_at = ?, duration_seconds = ?, end_reason = ?,
      ending_wallet_balance = ? WHERE id = ? AND status = 'active'`)
      .run(now, durationSeconds, reason, wallet.balance, call.id);
    return this.db.prepare('SELECT * FROM calls WHERE id = ?').get(call.id) as CallRow;
  }

  private ownedCall(userId: string, id: string) {
    const call = this.db.prepare('SELECT * FROM calls WHERE id = ? AND caller_id = ?').get(id, userId) as CallRow | undefined;
    if (!call) throw new ApiError(404, 'Call not found', 'CALL_NOT_FOUND');
    return call;
  }

  private durationSeconds(call: CallRow, now: number) {
    return call.status === 'ended' ? call.duration_seconds : Math.max(0, Math.floor((now - call.started_at) / 1000));
  }

  private historyStatus(call: CallRow): CallHistoryStatus {
    if (call.status === 'active') return 'active';
    if (call.end_reason === 'manual') return 'completed';
    if (call.end_reason === 'insufficient_balance') return 'auto_ended';
    return 'ended';
  }

  private readHistorySummary(userId: string, now: number) {
    const row = this.db.prepare(`SELECT
      COUNT(*) AS total_calls,
      COALESCE(SUM(CASE WHEN status = 'active'
        THEN MAX(0, CAST((? - started_at) / 1000 AS INTEGER))
        ELSE duration_seconds END), 0) AS total_duration_seconds,
      COALESCE(SUM(total_charged), 0) AS total_amount_spent,
      COALESCE(SUM(CASE WHEN status = 'ended' AND end_reason = 'manual' THEN 1 ELSE 0 END), 0) AS completed_calls
      FROM calls WHERE caller_id = ?`).get(now, userId) as {
        total_calls: number; total_duration_seconds: number; total_amount_spent: number; completed_calls: number;
      };
    return {
      totalCalls: row.total_calls,
      totalDurationSeconds: row.total_duration_seconds,
      totalMinutesTalked: Math.round((row.total_duration_seconds / 60) * 100) / 100,
      totalAmountSpent: row.total_amount_spent,
      completedCalls: row.completed_calls,
    };
  }

  private snapshot(call: CallRow, now: number) {
    const listener = this.db.prepare('SELECT id, name, bio FROM listeners WHERE id = ?').get(call.listener_id);
    const wallet = this.db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(call.caller_id) as { balance: number };
    const elapsedSeconds = this.durationSeconds(call, now);
    return {
      id: call.id,
      listener,
      status: call.status,
      startedAt: new Date(call.started_at).toISOString(),
      endedAt: call.ended_at === null ? null : new Date(call.ended_at).toISOString(),
      serverTime: new Date(now).toISOString(),
      elapsedSeconds,
      durationSeconds: elapsedSeconds,
      chargedMinutes: call.charged_minutes,
      totalCharged: call.total_charged,
      balance: wallet.balance,
      startWalletBalance: call.start_wallet_balance,
      endingWalletBalance: call.ending_wallet_balance,
      endReason: call.end_reason,
      createdAt: new Date(call.created_at).toISOString(),
      currency: 'INR',
      ratePerMinute: 1,
    };
  }
}
