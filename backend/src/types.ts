import type Database from 'better-sqlite3';
import type { Request } from 'express';
import type { Clock } from './utils/clock';

export interface AppDependencies {
  db: Database.Database;
  clock: Clock;
  otpGenerator: () => string;
  nodeEnv: string;
  otpTtlSeconds: number;
  sessionTtlSeconds: number;
}

export type AuthenticatedRequest = Request & {
  userId?: string;
};

export interface CallRow {
  id: string;
  caller_id: string;
  listener_id: string;
  status: 'active' | 'ended';
  started_at: number;
  ended_at: number | null;
  charged_minutes: number;
  total_charged: number;
  duration_seconds: number;
  start_wallet_balance: number | null;
  ending_wallet_balance: number | null;
  end_reason: 'manual' | 'insufficient_balance' | null;
  created_at: number;
}

export type CallHistoryStatus = 'active' | 'completed' | 'ended' | 'auto_ended';

export interface CallHistorySummary {
  totalCalls: number;
  totalDurationSeconds: number;
  totalMinutesTalked: number;
  totalAmountSpent: number;
  completedCalls: number;
}

export interface CallHistoryPage {
  items: Array<{
    id: string;
    listener: { id: string; name: string; bio: string; ratePerMinute: number; currency: 'INR' };
    status: CallHistoryStatus;
    endReason: 'manual' | 'insufficient_balance' | null;
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number;
    totalCharged: number;
    startWalletBalance: number | null;
    endingWalletBalance: number | null;
    currency: 'INR';
  }>;
  summary: CallHistorySummary;
  pagination: { limit: number; offset: number; total: number; hasMore: boolean };
  total_count: number;
}
