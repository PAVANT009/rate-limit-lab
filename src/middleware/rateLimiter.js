import { fixedWindowLimit } from '../limiters/fixedWindow.js';
import { tokenBucketLimit } from '../limiters/tokenBucket.js';

function applyHeaders(res, result) {
  res.set('X-RateLimit-Limit', String(result.limit));
  res.set('X-RateLimit-Remaining', String(result.remaining));
  res.set('X-RateLimit-Reset', String(Math.ceil(result.resetTime.getTime() / 1000)));

  if (!result.allowed) {
    res.set('Retry-After', String(Math.max(result.retryAfterSeconds, 1)));
  }
}

export function rateLimiter({ redis, policy }) {
  return async function rateLimiterMiddleware(req, res, next) {
    try {
      const identity = policy.identity(req);
      const key = `rate-limit:${policy.name}:${identity}`;

      const result = policy.algorithm === 'fixed-window'
        ? await fixedWindowLimit(redis, {
          key,
          limit: policy.limit,
          windowMs: policy.windowMs
        })
        : await tokenBucketLimit(redis, {
          key,
          capacity: policy.capacity,
          refillRatePerSecond: policy.refillRatePerSecond,
          cost: policy.cost || 1
        });

      applyHeaders(res, result);

      if (!result.allowed) {
        return res.status(429).json({
          error: 'Too Many Requests',
          message: `Rate limit exceeded for ${policy.name}.`,
          retryAfterSeconds: Math.max(result.retryAfterSeconds, 1)
        });
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

