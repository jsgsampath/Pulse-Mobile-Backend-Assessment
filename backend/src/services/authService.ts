import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { ApiError } from '../utils/errors';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export class AuthService {
  constructor(
    private db: Database.Database,
    private clock: () => number,
    private otpTtlSeconds: number,
    private sessionTtlSeconds: number,
    private nodeEnv: string,
    private otpGenerator = () => String(randomInt(100000, 1000000)),
  ) {}

  requestOtp(phone: string) {
    const now = this.clock();
    const code = this.otpGenerator();
    const issueOtp = this.db.transaction(() => {
      this.db.prepare(`INSERT OR IGNORE INTO users(id, phone_number, created_at, updated_at, account_status)
        VALUES (?, ?, ?, ?, 'active')`).run(randomUUID(), phone, now, now);
      const user = this.db.prepare('SELECT id FROM users WHERE phone_number = ?').get(phone) as { id: string } | undefined;
      if (!user) throw new ApiError(500, 'Could not create caller account', 'ACCOUNT_CREATE_FAILED');
      this.db.prepare('INSERT OR IGNORE INTO wallets(user_id, balance, updated_at) VALUES (?, 0, ?)').run(user.id, now);
      this.db.prepare('UPDATE otp_records SET consumed_at = ? WHERE phone = ? AND consumed_at IS NULL').run(now, phone);
      this.db.prepare('INSERT INTO otp_records(id, phone, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(randomBytes(16).toString('hex'), phone, hash(code), now + this.otpTtlSeconds * 1000, now);
    });
    issueOtp();
    if (this.nodeEnv === 'development') console.info(`Development OTP for ${phone}: ${code}`);
    return { phone, expiresInSeconds: this.otpTtlSeconds, ...(this.nodeEnv === 'development' ? { developmentCode: code } : {}) };
  }

  verifyOtp(phone: string, code: string) {
    const now = this.clock();
    const row = this.db.prepare(`SELECT id, code_hash, expires_at FROM otp_records
      WHERE phone = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`).get(phone) as
      { id: string; code_hash: string; expires_at: number } | undefined;
    if (!row || row.expires_at <= now || hash(code) !== row.code_hash) {
      throw new ApiError(401, 'Invalid or expired verification code', 'INVALID_OTP');
    }
    const token = randomBytes(32).toString('base64url');
    const consume = this.db.transaction(() => {
      const result = this.db.prepare('UPDATE otp_records SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?')
        .run(now, row.id, now);
      if (result.changes !== 1) throw new ApiError(401, 'Invalid or expired verification code', 'INVALID_OTP');
      const user = this.db.prepare("SELECT id FROM users WHERE phone_number = ? AND account_status = 'active'").get(phone) as { id: string } | undefined;
      if (!user) throw new ApiError(404, 'Phone number is not registered', 'PHONE_NOT_FOUND');
      this.db.prepare('INSERT INTO sessions(token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
        .run(hash(token), user.id, now + this.sessionTtlSeconds * 1000, now);
      return user.id;
    });
    const userId = consume();
    return { token, tokenType: 'Bearer', expiresInSeconds: this.sessionTtlSeconds, userId };
  }

  authenticate(token: string) {
    const row = this.db.prepare(`SELECT sessions.user_id FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.account_status = 'active'`)
      .get(hash(token), this.clock()) as { user_id: string } | undefined;
    return row?.user_id;
  }

  me(userId: string) {
    const user = this.db.prepare('SELECT id, phone_number, created_at, updated_at, account_status FROM users WHERE id = ?').get(userId) as
      { id: string; phone_number: string; created_at: number; updated_at: number; account_status: 'active' | 'disabled' } | undefined;
    if (!user) throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
    return {
      id: user.id,
      phoneNumber: user.phone_number,
      createdAt: new Date(user.created_at).toISOString(),
      updatedAt: new Date(user.updated_at).toISOString(),
      accountStatus: user.account_status,
    };
  }
}
