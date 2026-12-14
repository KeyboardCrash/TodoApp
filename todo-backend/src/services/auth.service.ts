import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

import { config } from '../config/env';
import { User, type UserDocument } from '../models/User';
import type { PublicUser } from '../types';
import { AppError } from '../utils/errors';
import type { LoginInput, RegisterInput } from '../validation/schemas';

let dummyHash: string | undefined;

async function getDummyHash(): Promise<string> {
  dummyHash ??= await bcrypt.hash('not-a-real-password', config.bcryptRounds);
  return dummyHash;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

function accountCreatedAt(user: UserDocument & { _id: unknown }): Date {
  if (user.createdAt instanceof Date && !Number.isNaN(user.createdAt.getTime())) {
    return user.createdAt;
  }

  // Users created by TodoApp 1.x predate the `timestamps: true` schema and do
  // not have a createdAt field. The ObjectId still encodes their creation time.
  if (user._id instanceof Types.ObjectId) {
    return user._id.getTimestamp();
  }

  return new Date();
}

function toPublicUser(user: UserDocument & { _id: unknown }): PublicUser {
  return {
    id: String(user._id),
    username: user.username,
    createdAt: accountCreatedAt(user).toISOString(),
  };
}

function signToken(user: UserDocument & { _id: unknown }): string {
  return jwt.sign({ username: user.username }, config.jwtSecret, {
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
    issuer: 'todoapp',
    audience: 'todoapp-web',
  });
}

function createAuthResult(user: UserDocument & { _id: unknown }): AuthResult {
  return {
    token: signToken(user),
    user: toPublicUser(user),
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existingUser = await User.exists({ username: input.username }).exec();

  if (existingUser) {
    throw new AppError(409, 'USERNAME_TAKEN', 'That username is already taken');
  }

  const user = await User.create({
    username: input.username,
    password: input.password,
  });

  return createAuthResult(user);
}

export async function authenticateUser(input: LoginInput): Promise<AuthResult> {
  const user = await User.findOne({ username: input.username })
    .select('+password')
    .exec();

  // Always run a bcrypt comparison, even for unknown users, so that response
  // timing does not reveal whether a username exists.
  const passwordHash = user?.password ?? (await getDummyHash());
  const passwordMatches = await bcrypt.compare(input.password, passwordHash);

  if (!user || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
  }

  return createAuthResult(user);
}

export async function getUserProfile(userId: string): Promise<PublicUser> {
  const user = await User.findById(userId).select('username createdAt').exec();

  if (!user) {
    throw new AppError(401, 'INVALID_TOKEN', 'Your session is no longer valid');
  }

  return toPublicUser(user);
}
