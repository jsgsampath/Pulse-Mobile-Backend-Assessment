export interface ApiErrorShape { code: string; message: string; details?: { path: string; message: string }[] }
export interface ApiEnvelope<T> { data: T }
export interface OtpRequest { phone: string; expiresInSeconds: number; developmentCode?: string }
export interface Session { token: string; tokenType: 'Bearer'; expiresInSeconds: number; userId: string }
export interface AccountProfile { id: string; phoneNumber: string; createdAt: string; updatedAt: string; accountStatus: 'active' | 'disabled' }
export interface Wallet { balance: number; currency: 'INR'; updatedAt?: string }
export interface Listener { id: string; name: string; bio: string; ratePerMinute: number; currency: 'INR' }
export interface CallSnapshot {
  id: string; listener: Listener; status: 'active' | 'ended'; startedAt: string; endedAt: string | null;
  serverTime: string;
  elapsedSeconds: number; durationSeconds: number; chargedMinutes: number; totalCharged: number; balance: number;
  startWalletBalance: number | null; endingWalletBalance: number | null;
  endReason: 'manual' | 'insufficient_balance' | null; createdAt: string;
  currency: 'INR'; ratePerMinute: number;
}
export type CallHistoryStatus = 'active' | 'completed' | 'ended' | 'auto_ended';
export interface CallHistoryItem {
  id: string;
  listener: Listener;
  status: CallHistoryStatus;
  endReason: 'manual' | 'insufficient_balance' | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  totalCharged: number;
  startWalletBalance: number | null;
  endingWalletBalance: number | null;
  currency: 'INR';
}
export interface CallHistoryPage {
  items: CallHistoryItem[];
  summary: {
    totalCalls: number;
    totalDurationSeconds: number;
    totalMinutesTalked: number;
    totalAmountSpent: number;
    completedCalls: number;
  };
  pagination: { limit: number; offset: number; total: number; hasMore: boolean };
  total_count: number;
}
