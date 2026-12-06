import type { Request, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../types';
import type { CallService } from '../services/callService';
import { ASHA_ID } from '../database';

const startSchema = z.object({ listener_id: z.string().min(1) });
const idSchema = z.object({ id: z.string().uuid() });
const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const callController = (calls: CallService) => ({
  start(req: AuthenticatedRequest, res: Response) {
    const input = startSchema.parse(req.body);
    const result = calls.start(req.userId!, input.listener_id);
    res.status(201).json({ data: result });
  },
  get(req: AuthenticatedRequest, res: Response) {
    const { id } = idSchema.parse(req.params);
    res.json({ data: calls.get(req.userId!, id) });
  },
  history(req: AuthenticatedRequest, res: Response) {
    const query = historyQuerySchema.parse(req.query);
    res.json({ data: calls.history(req.userId!, query.limit, query.offset) });
  },
  historySummary(req: AuthenticatedRequest, res: Response) {
    res.json({ data: calls.historySummary(req.userId!) });
  },
  heartbeat(req: AuthenticatedRequest, res: Response) {
    const { id } = idSchema.parse(req.params);
    res.json({ data: calls.heartbeat(req.userId!, id) });
  },
  end(req: AuthenticatedRequest, res: Response) {
    const { id } = idSchema.parse(req.params);
    res.json({ data: calls.end(req.userId!, id) });
  },
});

export const listenerController = (_req: Request, res: Response) => {
  res.json({ data: [{ id: ASHA_ID, name: 'Asha', bio: 'A warm, thoughtful listener who is here for a good conversation.', ratePerMinute: 1, currency: 'INR' }] });
};
