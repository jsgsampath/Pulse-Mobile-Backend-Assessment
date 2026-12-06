import type { RequestHandler } from 'express';
import type { AuthenticatedRequest } from '../types';
import type { AuthService } from '../services/authService';
import { ApiError } from '../utils/errors';

export const authenticate = (auth: AuthService): RequestHandler => (req, _res, next) => {
  const header = req.header('authorization');
  const match = header?.match(/^Bearer\s+(.+)$/i);
  const bearerToken = match?.[1];
  const userId = bearerToken ? auth.authenticate(bearerToken) : undefined;
  if (!userId) return next(new ApiError(401, 'Authentication required', 'UNAUTHENTICATED'));
  (req as AuthenticatedRequest).userId = userId;
  next();
};
