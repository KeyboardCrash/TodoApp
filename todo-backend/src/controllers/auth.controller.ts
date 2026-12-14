import type { Request, Response } from 'express';

import { getAuthUser } from '../middleware/auth';
import {
  authenticateUser,
  getUserProfile,
  registerUser,
} from '../services/auth.service';
import type { LoginInput, RegisterInput } from '../validation/schemas';

export async function register(req: Request, res: Response): Promise<void> {
  const result = await registerUser(req.body as RegisterInput);
  res.status(201).json(result);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await authenticateUser(req.body as LoginInput);
  res.json(result);
}

export async function me(req: Request, res: Response): Promise<void> {
  const authUser = getAuthUser(req);
  const user = await getUserProfile(authUser.id);
  res.json({ user });
}
