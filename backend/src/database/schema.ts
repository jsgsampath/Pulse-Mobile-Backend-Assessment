export const schema = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone_number TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'disabled'))
);
CREATE TABLE IF NOT EXISTS listeners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  bio TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS wallets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  call_id TEXT REFERENCES calls(id),
  kind TEXT NOT NULL CHECK (kind IN ('topup', 'call_charge')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  billing_minute INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(call_id, billing_minute)
);
CREATE INDEX IF NOT EXISTS transactions_user_created ON transactions(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  caller_id TEXT NOT NULL REFERENCES users(id),
  listener_id TEXT NOT NULL REFERENCES listeners(id),
  status TEXT NOT NULL CHECK (status IN ('active', 'ended')),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  charged_minutes INTEGER NOT NULL DEFAULT 0 CHECK (charged_minutes >= 0),
  total_charged INTEGER NOT NULL DEFAULT 0 CHECK (total_charged >= 0),
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  start_wallet_balance INTEGER CHECK (start_wallet_balance IS NULL OR start_wallet_balance >= 0),
  ending_wallet_balance INTEGER CHECK (ending_wallet_balance IS NULL OR ending_wallet_balance >= 0),
  end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('manual', 'insufficient_balance')),
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS otp_records (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS otp_phone_created ON otp_records(phone, created_at DESC);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
`;
