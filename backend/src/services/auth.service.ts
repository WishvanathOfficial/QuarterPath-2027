import bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import { env } from '../config/env.js';
import { RefreshSession, User } from '../models/index.js';
import type { z } from 'zod';
import type { loginSchema, registerSchema } from '../validators/auth.validator.js';

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;
type UserRecord = { id: string; name: string; email: string; passwordHash: string };
type SessionRecord = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  save(): Promise<unknown>;
};

export class AuthError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const publicUser = (user: UserRecord) => ({ id: user.id, name: user.name, email: user.email });
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

async function issue(user: UserRecord) {
  const id = randomUUID();
  const refreshToken = jwt.sign({ sub: user.id, jti: id }, env.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
  });
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await RefreshSession.create({ id, userId: user.id, tokenHash: hash(refreshToken), expiresAt });
  const accessToken = jwt.sign({ sub: user.id }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  return { user: publicUser(user), accessToken, refreshToken, expiresAt };
}

export async function register(input: RegisterInput) {
  const existing = await User.findOne({ where: { email: input.email } });
  if (existing)
    throw new AuthError(409, 'ACCOUNT_EXISTS', 'An account with this email already exists.');
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = (await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
  })) as unknown as UserRecord;
  return issue(user);
}

export async function login(input: LoginInput) {
  const user = (await User.findOne({
    where: { email: input.email },
  })) as unknown as UserRecord | null;
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.');
  return issue(user);
}

export async function refresh(raw: string) {
  let claims: jwt.JwtPayload;
  try {
    const decoded = jwt.verify(raw, env.JWT_REFRESH_SECRET);
    if (typeof decoded === 'string' || !decoded.sub || !decoded.jti)
      throw new Error('Invalid token');
    claims = decoded;
  } catch {
    throw new AuthError(401, 'INVALID_SESSION', 'Session expired.');
  }
  const session = (await RefreshSession.findOne({
    where: { id: claims.jti, userId: claims.sub, tokenHash: hash(raw) },
  })) as unknown as SessionRecord | null;
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now())
    throw new AuthError(401, 'INVALID_SESSION', 'Session expired.');
  const user = (await User.findByPk(claims.sub)) as unknown as UserRecord | null;
  if (!user) throw new AuthError(401, 'INVALID_SESSION', 'Session expired.');
  session.revokedAt = new Date();
  await session.save();
  return issue(user);
}

export async function logout(raw: string | undefined) {
  if (raw)
    await RefreshSession.update(
      { revokedAt: new Date() },
      { where: { tokenHash: hash(raw), revokedAt: { [Op.is]: null } } },
    );
}

export async function me(userId: string) {
  const user = (await User.findByPk(userId)) as unknown as UserRecord | null;
  if (!user) throw new AuthError(401, 'INVALID_SESSION', 'Session expired.');
  return publicUser(user);
}
