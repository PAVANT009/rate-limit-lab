import assert from 'node:assert/strict';
import test from 'node:test';
import { fixedWindowLimit } from '../src/limiters/fixedWindow.js';
import { tokenBucketLimit } from '../src/limiters/tokenBucket.js';

class MemoryRedis {
  constructor() {
    this.values = new Map();
    this.hashes = new Map();
    this.expires = new Map();
  }

  cleanup(key) {
    const expiresAt = this.expires.get(key);
    if (expiresAt && expiresAt <= Date.now()) {
      this.values.delete(key);
      this.hashes.delete(key);
      this.expires.delete(key);
    }
  }

  async eval(script, { keys, arguments: args }) {
    const key = keys[0];
    this.cleanup(key);

    if (script.includes('INCR')) {
      const windowMs = Number(args[0]);
      const current = (this.values.get(key) || 0) + 1;
      this.values.set(key, current);
      if (current === 1) {
        this.expires.set(key, Date.now() + windowMs);
      }
      return [current, this.expires.get(key) - Date.now()];
    }

    const capacity = Number(args[0]);
    const refillPerMs = Number(args[1]);
    const cost = Number(args[2]);
    const now = Number(args[3]);
    const ttlMs = Number(args[4]);
    const hash = this.hashes.get(key) || { tokens: capacity, updated_at: now };
    const elapsed = Math.max(0, now - hash.updated_at);
    let tokens = Math.min(capacity, hash.tokens + elapsed * refillPerMs);
    let allowed = 0;

    if (tokens >= cost) {
      tokens -= cost;
      allowed = 1;
    }

    this.hashes.set(key, { tokens, updated_at: now });
    this.expires.set(key, now + ttlMs);

    const retryAfterMs = allowed ? 0 : Math.ceil((cost - tokens) / refillPerMs);
    return [allowed, Math.floor(tokens), retryAfterMs];
  }
}

test('fixed window rejects requests after the limit', async () => {
  const redis = new MemoryRedis();
  const options = { key: 'test:fixed', limit: 2, windowMs: 60_000 };

  assert.equal((await fixedWindowLimit(redis, options)).allowed, true);
  assert.equal((await fixedWindowLimit(redis, options)).allowed, true);

  const rejected = await fixedWindowLimit(redis, options);
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.remaining, 0);
  assert.equal(rejected.retryAfterSeconds > 0, true);
});

test('token bucket allows bursts up to capacity', async () => {
  const redis = new MemoryRedis();
  const options = {
    key: 'test:bucket',
    capacity: 2,
    refillRatePerSecond: 1
  };

  assert.equal((await tokenBucketLimit(redis, options)).allowed, true);
  assert.equal((await tokenBucketLimit(redis, options)).allowed, true);

  const rejected = await tokenBucketLimit(redis, options);
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.remaining, 0);
  assert.equal(rejected.retryAfterSeconds >= 1, true);
});

