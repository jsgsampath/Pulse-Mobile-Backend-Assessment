import { formatStopwatchDuration } from './callTimer';
import type { CallHistoryStatus } from '../types/api';

export function formatCallDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatCallTime(iso: string | null) {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function formatCallDuration(seconds: number) {
  return formatStopwatchDuration(seconds);
}

export function formatRupees(amount: number) {
  return `₹${Math.max(0, Math.floor(amount)).toLocaleString('en-IN')}`;
}

export function callStatusLabel(status: CallHistoryStatus) {
  switch (status) {
    case 'active': return 'In progress';
    case 'completed': return 'Completed';
    case 'auto_ended': return 'Auto-ended';
    default: return 'Ended';
  }
}
