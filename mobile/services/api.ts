import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AccountProfile, ApiEnvelope, ApiErrorShape, CallHistoryPage, CallSnapshot, Listener, OtpRequest, Session, Wallet } from '../types/api';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const TOKEN_KEY = 'pulse.auth.token';
let webSessionToken: string | null = null;

async function readToken() {
  return Platform.OS === 'web' ? webSessionToken : SecureStore.getItemAsync(TOKEN_KEY);
}

async function writeToken(token: string | null) {
  if (Platform.OS === 'web') {
    webSessionToken = token;
    return;
  }
  if (token === null) await SecureStore.deleteItemAsync(TOKEN_KEY);
  else await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly code: string) { super(message); }
}

async function request<T>(path: string, init: RequestInit = {}, authenticated = false): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (authenticated) {
    const token = await readToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('Could not reach Pulse. Check your connection and API address.', 0, 'NETWORK_ERROR');
  }
  const body = await response.json().catch(() => null) as { data?: T; error?: ApiErrorShape } | null;
  if (!response.ok || !body?.data) {
    throw new ApiError(body?.error?.message ?? 'The server returned an unexpected response.', response.status, body?.error?.code ?? 'API_ERROR');
  }
  return body.data;
}

export const api = {
  requestOtp(phone: string) { return request<OtpRequest>('/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone }) }); },
  async verifyOtp(phone: string, code: string) {
    const session = await request<Session>('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code }) });
    await writeToken(session.token);
    return session;
  },
  async logout() { await writeToken(null); },
  async hasSession() { return Boolean(await readToken()); },
  me() { return request<AccountProfile>('/auth/me', {}, true); },
  wallet() { return request<Wallet>('/wallet', {}, true); },
  topUp(amount: number) { return request<Wallet>('/wallet/topups', { method: 'POST', body: JSON.stringify({ amount }) }, true); },
  listeners() { return request<Listener[]>('/listeners', {}, true); },
  startCall(listenerId: string) { return request<CallSnapshot>('/calls', { method: 'POST', body: JSON.stringify({ listener_id: listenerId }) }, true); },
  getCall(id: string) { return request<CallSnapshot>(`/calls/${encodeURIComponent(id)}`, {}, true); },
  heartbeat(id: string) { return request<CallSnapshot>(`/calls/${encodeURIComponent(id)}/heartbeat`, { method: 'POST', body: '{}' }, true); },
  endCall(id: string) { return request<CallSnapshot>(`/calls/${encodeURIComponent(id)}/end`, { method: 'POST', body: '{}' }, true); },
  callHistory(limit = 20, offset = 0) { return request<CallHistoryPage>(`/calls/history?limit=${limit}&offset=${offset}`, {}, true); },
  callHistorySummary() { return request<CallHistoryPage['summary']>('/calls/history/summary', {}, true); },
};

export function apiUrl() { return API_URL; }
export type { ApiEnvelope };
