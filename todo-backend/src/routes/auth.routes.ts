import { Router } from 'express';

import { login, me, register } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validation/schemas';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  register,
);
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), login);
authRouter.get('/me', requireAuth, me);
