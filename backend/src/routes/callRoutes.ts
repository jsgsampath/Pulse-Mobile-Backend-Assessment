import { Router } from 'express';
import type { AuthService } from '../services/authService';
import type { CallService } from '../services/callService';
import { authenticate } from '../middleware/authenticate';
import { callController, listenerController } from '../controllers/callController';

export const callRoutes = (auth: AuthService, calls: CallService) => {
  const router = Router();
  const controller = callController(calls);
  router.use(authenticate(auth));
  router.post('/', controller.start);
  router.get('/history/summary', controller.historySummary);
  router.get('/history', controller.history);
  router.get('/:id', controller.get);
  router.post('/:id/heartbeat', controller.heartbeat);
  router.post('/:id/end', controller.end);
  return router;
};

export const listenerRoutes = (auth: AuthService) => {
  const router = Router();
  router.use(authenticate(auth));
  router.get('/', listenerController);
  return router;
};
