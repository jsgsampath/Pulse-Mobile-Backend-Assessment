import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  databasePath: process.env.DATABASE_PATH ?? path.resolve(process.cwd(), 'data/pulse.sqlite'),
  otpTtlSeconds: Number(process.env.OTP_TTL_SECONDS ?? 300),
};

if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
  throw new Error('PORT must be a valid TCP port');
}
if (!Number.isInteger(env.otpTtlSeconds) || env.otpTtlSeconds < 30) {
  throw new Error('OTP_TTL_SECONDS must be at least 30');
}
