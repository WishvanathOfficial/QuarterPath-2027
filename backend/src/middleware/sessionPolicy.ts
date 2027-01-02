import type { RequestHandler } from 'express';
import { env } from '../config/env.js';

// A bounded, per-process throttle. Multi-instance deployments need a shared edge limit.
export function sessionPolicy(max = 30): RequestHandler {
  const buckets = new Map<string, { until: number; count: number }>();
  return (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (request.method !== 'POST') return next();
    const origin = request.get('Origin');
    if (origin && origin !== env.CLIENT_ORIGIN) {
      return next(
        Object.assign(new Error('Untrusted request origin.'), { status: 403, code: 'FORBIDDEN' }),
      );
    }
    if (!['/register', '/login'].includes(request.path.toLowerCase().replace(/\/$/, '')))
      return next();
    const now = Date.now();
    const key = request.ip ?? 'unknown';
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= now) {
      if (buckets.size >= 10000) {
        for (const [ip, entry] of buckets) if (entry.until <= now) buckets.delete(ip);
      }
      bucket = { count: 0, until: now + 60000 };
      if (buckets.size < 10000) buckets.set(key, bucket);
    }
    if (!buckets.has(key) || ++bucket.count > max) {
      response.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
      return next(
        Object.assign(new Error('Too many attempts. Please try again shortly.'), {
          status: 429,
          code: 'RATE_LIMITED',
        }),
      );
    }
    next();
  };
}
