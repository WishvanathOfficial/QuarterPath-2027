import type { Response } from 'express';
import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import * as service from '../services/auth.service.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const cookieName = 'quarterpath.refresh';
function setCookie(response: Response, token: string, expires: Date) {
  response.cookie(cookieName, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    expires,
  });
}
function clearCookie(response: Response) {
  response.clearCookie(cookieName, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}
function sendSession(
  response: Response,
  session: Awaited<ReturnType<typeof service.login>>,
  status = 200,
) {
  setCookie(response, session.refreshToken, session.expiresAt);
  response.status(status).json({ data: { user: session.user, accessToken: session.accessToken } });
}

export const register = asyncHandler(async (request, response) => {
  const input = registerSchema.safeParse(request.body);
  if (!input.success) {
    response
      .status(400)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid account details.' } });
    return;
  }
  sendSession(response, await service.register(input.data), 201);
});
export const login = asyncHandler(async (request, response) => {
  const input = loginSchema.safeParse(request.body);
  if (!input.success) {
    response
      .status(400)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid login details.' } });
    return;
  }
  sendSession(response, await service.login(input.data));
});
export const refresh = asyncHandler(async (request, response) => {
  const raw = request.cookies?.[cookieName] as string | undefined;
  if (!raw) throw new service.AuthError(401, 'INVALID_SESSION', 'Session expired.');
  try {
    sendSession(response, await service.refresh(raw));
  } catch (error) {
    if (error instanceof service.AuthError && error.status === 401) clearCookie(response);
    throw error;
  }
});
export const logout = asyncHandler(async (request, response) => {
  await service.logout(request.cookies?.[cookieName] as string | undefined);
  clearCookie(response);
  response.json({ data: null });
});
export const me = asyncHandler(async (_request, response) => {
  response.json({ data: await service.me(response.locals.auth.userId as string) });
});
