import { Router } from 'express';
import type { AuthService } from '../services/authService';
import { authController } from '../controllers/authController';
import { authenticate } from '../middleware/authenticate';

export const authRoutes = (auth: AuthService) => {
  const router = Router();
  const controller = authController(auth);
  router.post('/otp/request', controller.requestOtp);
  router.post('/otp/verify', controller.verifyOtp);
  router.get('/me', authenticate(auth), controller.me);
  return router;
};
