import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

import { config } from '../config/env';
import type { AuthUser } from '../types';
import { AppError } from '../utils/errors';

const BEARER_PREFIX = 'Bearer ';

function extractToken(req: Request): string | undefined {
  const authorization = req.header('authorization');

  if (authorization?.startsWith(BEARER_PREFIX)) {
    return authorization.slice(BEARER_PREFIX.length).trim() || undefined;
  }

  // Kept for clients using the pre-2.0 header while people migrate.
  const legacyToken = req.header('x-access-token');
  if (!legacyToken) {
    return undefined;
  }

  return legacyToken.startsWith(BEARER_PREFIX)
    ? legacyToken.slice(BEARER_PREFIX.length).trim()
    : legacyToken.trim();
}

function decodeToken(token: string): AuthUser {
  let decoded: string | jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'todoapp',
      audience: 'todoapp-web',
    });
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or has expired');
  }

  if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
    throw new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or has expired');
  }

  const username = decoded.username;
  if (typeof username !== 'string') {
    throw new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or has expired');
  }

  return { id: decoded.sub, username };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractToken(req);

  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  req.user = decodeToken(token);
  next();
}

export function getAuthUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  return req.user;
}
