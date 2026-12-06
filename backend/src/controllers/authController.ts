import type { Request, Response } from 'express';
import { z } from 'zod';
import type { AuthService } from '../services/authService';
import type { AuthenticatedRequest } from '../types';

const phoneSchema = z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number');
const otpRequestSchema = z.object({ phone: phoneSchema });
const otpVerifySchema = z.object({ phone: phoneSchema, code: z.string().regex(/^\d{6}$/, 'Code must be six digits') });

export const authController = (auth: AuthService) => ({
  requestOtp(req: Request, res: Response) {
    const input = otpRequestSchema.parse(req.body);
    res.status(200).json({ data: auth.requestOtp(input.phone) });
  },
  verifyOtp(req: Request, res: Response) {
    const input = otpVerifySchema.parse(req.body);
    res.status(200).json({ data: auth.verifyOtp(input.phone, input.code) });
  },
  me(req: AuthenticatedRequest, res: Response) {
    res.json({ data: auth.me(req.userId!) });
  },
});
