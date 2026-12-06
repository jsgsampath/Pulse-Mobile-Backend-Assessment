import type { Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../types';
import type { WalletService } from '../services/walletService';

const topUpSchema = z.object({ amount: z.number().int().positive().max(100000) });

export const walletController = (wallet: WalletService) => ({
  get(req: AuthenticatedRequest, res: Response) { res.json({ data: wallet.get(req.userId!) }); },
  topUp(req: AuthenticatedRequest, res: Response) {
    const input = topUpSchema.parse(req.body);
    res.status(201).json({ data: wallet.topUp(req.userId!, input.amount) });
  },
});
