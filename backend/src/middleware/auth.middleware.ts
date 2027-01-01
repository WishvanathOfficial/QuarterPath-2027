import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AuthenticatedRequest {
  userId: string;
}

export const requireAuth: RequestHandler = (request, response, next) => {
  const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) {
    response
      .status(401)
      .json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
    return;
  }
  try {
    const claims = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (typeof claims === 'string' || !claims.sub) throw new Error('Invalid token');
    response.locals.auth = { userId: claims.sub } satisfies AuthenticatedRequest;
    next();
  } catch {
    response.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
  }
};
