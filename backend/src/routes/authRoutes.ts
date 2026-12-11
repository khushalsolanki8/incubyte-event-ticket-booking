import { Router } from 'express';
import {
  authController,
  loginSchema,
  registerSchema,
} from '../controllers/authController';
import { authenticate } from '../middlewares/authMiddleware';
import { validateBody } from '../middlewares/validate';

export const authRoutes = Router();

authRoutes.post('/register', validateBody(registerSchema), authController.register);
authRoutes.post('/login', validateBody(loginSchema), authController.login);
authRoutes.get('/me', authenticate, authController.me);
