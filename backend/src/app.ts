import express from 'express';
import cors from 'cors';
import { randomInt } from 'node:crypto';
import type Database from 'better-sqlite3';
import { env } from './config/env';
import type { AppDependencies } from './types';
import { systemClock } from './utils/clock';
import { AuthService } from './services/authService';
import { WalletService } from './services/walletService';
import { CallService } from './services/callService';
import { authRoutes } from './routes/authRoutes';
import { walletRoutes } from './routes/walletRoutes';
import { callRoutes, listenerRoutes } from './routes/callRoutes';
import { errorHandler } from './middleware/errors';

export function createApp(db: Database.Database, options: Partial<Omit<AppDependencies, 'db'>> = {}) {
  const dependencies: AppDependencies = {
    db,
    clock: options.clock ?? systemClock,
    otpGenerator: options.otpGenerator ?? (() => String(randomInt(100000, 1000000))),
    nodeEnv: options.nodeEnv ?? env.nodeEnv,
    otpTtlSeconds: options.otpTtlSeconds ?? env.otpTtlSeconds,
    sessionTtlSeconds: options.sessionTtlSeconds ?? 30 * 24 * 60 * 60,
  };
  const auth = new AuthService(db, dependencies.clock, dependencies.otpTtlSeconds, dependencies.sessionTtlSeconds, dependencies.nodeEnv, dependencies.otpGenerator);
  const wallet = new WalletService(db, dependencies.clock);
  const calls = new CallService(db, dependencies.clock);
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', (_req, res) => res.json({ data: { status: 'ok' } }));
  app.use('/auth', authRoutes(auth));
  app.use('/wallet', walletRoutes(auth, wallet));
  app.use('/listeners', listenerRoutes(auth));
  app.use('/calls', callRoutes(auth, calls));
  app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));
  app.use(errorHandler);
  return app;
}
