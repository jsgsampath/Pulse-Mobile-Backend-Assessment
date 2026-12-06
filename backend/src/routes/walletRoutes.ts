import { Router } from 'express';
import type { AuthService } from '../services/authService';
import type { WalletService } from '../services/walletService';
import { authenticate } from '../middleware/authenticate';
import { walletController } from '../controllers/walletController';

export const walletRoutes = (auth: AuthService, wallet: WalletService) => {
  const router = Router();
  const controller = walletController(wallet);
  router.use(authenticate(auth));
  router.get('/', controller.get);
  router.post('/topups', controller.topUp);
  return router;
};
